/**
 * Подача бумаги через щель (docs/tz-print.md §3).
 *
 * Область ленты — свой прокручиваемый блок, его нижний край — линия щели. Всё, что ниже
 * линии, ещё в принтере; печать — это прокрутка блока рывками, прокрутка рукой — тот же
 * блок, поэтому бумага идёт через щель и при печати, и под пальцем. Сверху у ленты
 * распорка: пока бумаги меньше области, она держит чек на щели, а новый кусок — под ней.
 */

/** Характер подачи. */
export interface FeedStyle {
  /** Самый длинный рывок, px: меньше самой низкой строки ленты. */
  readonly line: number;
  /** Между рывками, мс. */
  readonly tick: number;
  /** Разгон длинного куска: каждый рывок короче прошлого в столько раз, но не короче fastest. */
  readonly accel: number;
  readonly fastest: number;
  /** Неровность рывков и пауз, 0..1. */
  readonly jitter: number;
  /** Рывков в блоке, после блока пауза. */
  readonly burst: number;
  /** Пауза между блоками, мс; при разгоне короче вместе с рывками. */
  readonly pause: number;
  /** Отдача в конце подачи: бумагу чуть тянет назад в щель, px. */
  readonly recoil: number;
  /** Отдача длится, мс. */
  readonly settle: number;
  /** Протяжка невышедшего остатка не дольше, мс (§3 п.6: не дольше 0,4 с). */
  readonly pull: number;
  /** Шаг протяжки, мс. */
  readonly pullTick: number;
  /**
   * Самый длинный шаг протяжки и рывка после отрыва, когда кадры опаздывают, px: меньше самой
   * низкой строки ленты.
   */
  readonly pullLine: number;
  /** Исходный чек после отрыва выходит без пауз и не дольше, мс (§4: весь отрыв ≤ 1,6 с). */
  readonly refeed: number;
  /** Прокрутка в это время после колеса, касания или клавиш прокрутки — рука, мс. */
  readonly hand: number;
  /** Бумагу у щели поправляют, когда прокрутка стоит столько, мс. */
  readonly scrollSettle: number;
}

export interface FeedOptions {
  readonly style: FeedStyle;
  /** Без анимации: бумага сразу в конечном положении. */
  readonly still: boolean;
  /** Подача стала / перестала идти (data-feeding). */
  readonly onFeeding: (feeding: boolean) => void;
  /** Всё, что было в очереди подачи, вышло или осталось в принтере. */
  readonly onIdle: () => void;
  /**
   * Сколько пикселей сверху области оставить над началом листа, px (телефон: место под табло,
   * docs/tz-mobile.md §6 п.2, п.4). Первый кусок листа встаёт началом на эту линию, и прокрутка
   * вверх до упора возвращает его туда. Без lead — 0, как от 1024 px.
   */
  readonly lead?: () => number;
}

const PIECE = '[data-chunk]';
/** Кусок, который остаётся в принтере, пока его не вытянут прокруткой (§3 п.8). */
const STAY = '[data-stay]';

/** Кадр при 60 Гц, мс. */
const FRAME = 1000 / 60;

/** Верх элемента в координатах содержимого области (offsetTop не зависит от zoom). */
function topIn(el: HTMLElement, root: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

/** Случайное отклонение ±jitter. */
function wobble(value: number, jitter: number): number {
  return value * (1 + (Math.random() * 2 - 1) * jitter);
}

export class Feeder {
  private readonly area: HTMLElement;
  private readonly spacer: HTMLElement;
  private readonly paper: HTMLElement;
  private readonly options: FeedOptions;
  private readonly seen = new WeakSet<Element>();
  private readonly queue: HTMLElement[] = [];
  private sheet: Element | null = null;
  private timer = 0;
  private frame = 0;
  private running = false;
  private idleTimer = 0;
  /** Когда человек последний раз сам листал ленту. */
  private touched = Number.NEGATIVE_INFINITY;
  /** Когда человек последний раз крутил колесо, касался ленты или жал клавиши прокрутки. */
  private reached = Number.NEGATIVE_INFINITY;
  /** Где подача сама поставила бумагу: прокрутка в другое место — рука. */
  private wrote = 0;
  private settleTimer = 0;
  /** Следующий кусок — первый на новом листе после отрыва. */
  private fresh = false;
  private readonly cleanup: (() => void)[] = [];

  constructor(area: HTMLElement, spacer: HTMLElement, paper: HTMLElement, options: FeedOptions) {
    this.area = area;
    this.spacer = spacer;
    this.paper = paper;
    this.options = options;
    this.reset();

    // само колесо ещё не рука: рукой считается только прокрутка, которая сдвинула бумагу
    const reach = () => {
      this.reached = performance.now();
    };
    const keys = (event: KeyboardEvent) => {
      if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(event.key)) reach();
    };
    area.addEventListener('wheel', reach, { passive: true });
    area.addEventListener('touchstart', reach, { passive: true });
    area.addEventListener('touchmove', reach, { passive: true });
    area.addEventListener('pointerdown', reach, { passive: true });
    area.addEventListener('keydown', keys);
    area.addEventListener('scroll', this.onScroll, { passive: true });
    this.cleanup.push(() => {
      area.removeEventListener('wheel', reach);
      area.removeEventListener('touchstart', reach);
      area.removeEventListener('touchmove', reach);
      area.removeEventListener('pointerdown', reach);
      area.removeEventListener('keydown', keys);
      area.removeEventListener('scroll', this.onScroll);
    });

    // колесо над левой колонкой листает ленту: страница сама не прокручивается
    const forward = (event: WheelEvent) => {
      if (area.contains(event.target as Node) || event.ctrlKey) return;
      const root = document.scrollingElement;
      if (root && root.scrollHeight > root.clientHeight) return;
      reach();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? area.clientHeight : 1;
      area.scrollTop += event.deltaY * unit;
    };
    window.addEventListener('wheel', forward, { passive: true });
    this.cleanup.push(() => window.removeEventListener('wheel', forward));

    if (typeof ResizeObserver === 'function') {
      let height = area.clientHeight;
      const observer = new ResizeObserver(() => {
        const next = area.clientHeight;
        if (next === height) return;
        this.fill();
        // область стала выше или ниже: у щели остаётся то же место бумаги
        const released = area.scrollTop + height - this.spacerHeight;
        height = next;
        this.setSpacer(Math.max(this.lead, next - released));
        this.scrollTo(released + this.spacerHeight - next);
      });
      observer.observe(area);
      this.cleanup.push(() => observer.disconnect());
    }
  }

  destroy() {
    this.stop();
    window.clearTimeout(this.idleTimer);
    window.clearTimeout(this.settleTimer);
    for (const off of this.cleanup) off();
  }

  /** Человек листал сам после момента at (performance.now()). */
  touchedSince(at: number): boolean {
    return this.touched > at;
  }

  /** Линия начала листа сменилась (табло показалось, скрылось, поменяло высоту). */
  relead() {
    this.fill();
    if (!this.running) this.normalize();
  }

  /**
   * Телефон (docs/tz-mobile.md §6 п.2): исходный чек короче места от табло до щели — под ним
   * чистая бумага до щели, иначе верх чека не встанет под табло. Пока на листе один кусок.
   */
  private fill() {
    const pieces = this.paper.querySelectorAll<HTMLElement>(PIECE);
    const piece = pieces[0];
    if (pieces.length !== 1 || !piece) return;
    const lead = this.lead;
    const edge = topIn(piece, this.area) - topIn(this.paper, this.area);
    piece.style.minHeight = lead ? `${Math.floor(this.area.clientHeight - lead - edge)}px` : '';
  }

  /** Новый лист: вся бумага в принтере, очередь пуста. */
  reset() {
    this.stop();
    this.queue.length = 0;
    this.setSpacer(this.area.clientHeight);
    this.scrollTo(0);
  }

  /** Найти куски, которых ещё не было, и поставить их в очередь подачи. */
  scan() {
    // новый лист (после отрыва лента монтируется заново): он весь ещё в принтере
    const sheet = this.paper.firstElementChild;
    if (sheet !== this.sheet) {
      if (this.sheet) {
        this.reset();
        this.fresh = true;
      }
      this.sheet = sheet;
    }
    for (const piece of this.paper.querySelectorAll<HTMLElement>(PIECE)) {
      if (this.seen.has(piece)) continue;
      this.seen.add(piece);
      if (!piece.closest(STAY)) this.queue.push(piece);
    }
    // пустой лист (после отрыва): из щели выходит только зубчатый край
    if (sheet instanceof HTMLElement && !this.seen.has(sheet) && !sheet.querySelector(PIECE)) {
      this.seen.add(sheet);
      this.queue.push(sheet);
    }
    this.fill();
    this.next();
  }

  private get lead(): number {
    return this.options.lead?.() ?? 0;
  }

  private get spacerHeight(): number {
    return this.spacer.offsetHeight;
  }

  private scrollTo(top: number) {
    this.area.scrollTop = top;
    this.wrote = this.area.scrollTop;
  }

  private setSpacer(height: number) {
    this.spacer.style.height = `${Math.round(height)}px`;
  }

  /** Бумага у щели: держать её на месте, а распорку оставить только под короткий чек. */
  private normalize() {
    const { area } = this;
    const released = area.scrollTop + area.clientHeight - this.spacerHeight;
    const spacer = Math.max(this.lead, area.clientHeight - released);
    const delta = this.spacerHeight - spacer;
    if (Math.abs(delta) < 1) return;
    const top = area.scrollTop - delta;
    this.setSpacer(spacer);
    this.scrollTo(top);
  }

  private onScroll = () => {
    const moved = Math.abs(this.area.scrollTop - this.wrote) >= 1;
    this.wrote = this.area.scrollTop;
    if (moved && performance.now() - this.reached < this.options.style.hand) this.hand();
    if (this.running) return;
    window.clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => this.normalize(), this.options.style.scrollSettle);
  };

  /** Рука важнее принтера (§3 п.7): подача прекращается, дальше человек листает сам. */
  private hand() {
    this.touched = performance.now();
    if (!this.running) return;
    this.stop();
    this.queue.length = 0;
    this.finish();
  }

  /** Следующий шаг не раньше чем через ms и всегда в новом кадре: за кадр бумага сдвигается один раз. */
  private after(ms: number, step: () => void) {
    if (ms <= FRAME) {
      this.frame = window.requestAnimationFrame(step);
      return;
    }
    this.timer = window.setTimeout(
      () => {
        this.frame = window.requestAnimationFrame(step);
      },
      ms - FRAME / 2,
    );
  }

  private stop() {
    window.clearTimeout(this.timer);
    window.cancelAnimationFrame(this.frame);
    this.paper.style.transform = '';
    if (this.running) {
      this.running = false;
      this.options.onFeeding(false);
    }
  }

  private next() {
    if (this.running) return;
    const piece = this.queue.shift();
    if (!piece) {
      this.finish();
      return;
    }
    if (!piece.isConnected) {
      this.next();
      return;
    }
    this.running = true;
    this.options.onFeeding(true);
    this.feed(piece);
  }

  private finish() {
    window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(
      () => {
        if (!this.running && !this.queue.length) this.options.onIdle();
      },
      this.options.still ? 0 : this.options.style.tick,
    );
  }

  private done() {
    this.running = false;
    this.options.onFeeding(false);
    this.normalize();
    this.next();
  }

  /**
   * Куда встать после подачи куска: короткий — конец у щели, длинный — начало у верха области,
   * первый кусок листа — начало на линии lead.
   */
  private target(piece: HTMLElement): { start: number; end: number } {
    const { area } = this;
    const first = this.paper.querySelector(PIECE) === piece;
    // первый кусок листа выходит вместе с зубчатым краем над ним
    const top = topIn(first ? this.paper : piece, area);
    const bottom = topIn(piece, area) + piece.offsetHeight;
    const max = area.scrollHeight - area.clientHeight;
    return {
      start: Math.min(max, Math.max(0, top - area.clientHeight)),
      end: Math.min(max, Math.max(0, bottom - area.clientHeight), top - (first ? this.lead : 0)),
    };
  }

  private feed(piece: HTMLElement) {
    const { area, options } = this;
    const { style } = options;
    const { start, end } = this.target(piece);
    // зубчатый край пустого листа и исходный чек после отрыва идут одним быстрым выездом
    const fresh = this.fresh;
    if (piece.matches(PIECE)) this.fresh = false;

    if (options.still) {
      this.scrollTo(Math.max(area.scrollTop, end));
      this.done();
      return;
    }

    // протяжка: остаток прошлых кусков быстро выходит, пока новый кусок не встанет у щели
    const from = area.scrollTop;
    const pull = Math.max(0, start - from);
    // ровными шагами короче строки, по шагу за кадр: строки остатка тоже выходят из щели по частям
    const pullSteps = pull > 0 ? Math.ceil(pull / style.pullLine) : 0;
    const pullTick = pullSteps ? Math.min(style.pullTick, style.pull / pullSteps) : 0;
    let step = 0;

    const pulling = () => {
      step += 1;
      this.scrollTo(from + (pull * step) / pullSteps);
      if (step < pullSteps) this.after(pullTick, pulling);
      else this.after(style.tick, printing);
    };

    // после отрыва — те же рывки блоками, но к сроку по часам (весь отрыв ≤ 1,6 с): запас
    // времени сверх кадра на рывок делится на оставшиеся паузы; нет запаса — рывок в строку
    // каждый кадр, без пауз; на медленной машине кадры реже, а срок тот же: кадр, который
    // пришёл позже, несёт рывок длиннее, но не длиннее pullLine — строка всё равно по частям
    let beat = FRAME;
    let chained = 0;
    const refeeding = (deadline: number, burst: number) => {
      const clock = performance.now();
      if (chained) beat = Math.max(FRAME, clock - chained);
      const now = area.scrollTop;
      const left = deadline - clock;
      const frames = Math.ceil((end - now) / style.line);
      const spare = left - frames * beat;
      // неровность рывков — из того же запаса, но паузам его достаётся больше
      const loose = Math.min(1, Math.max(0, spare) / Math.max(left, FRAME));
      const due = (end - now) / Math.max(1, Math.floor(left / beat));
      const size = Math.min(
        style.pullLine,
        Math.max(style.line * (1 - Math.random() * style.jitter * loose), due),
      );
      this.scrollTo(Math.min(end, now + size));
      chained = 0;
      if (area.scrollTop >= end - 1 || area.scrollTop <= now + 0.5) {
        if (left - FRAME >= 2 * style.settle) this.recoil();
        else this.done();
        return;
      }
      if (burst > 1) {
        chained = clock;
        this.after(0, () => refeeding(deadline, burst - 1));
        return;
      }
      const pauses = Math.max(1, Math.floor(frames / style.burst));
      // пауза — пропущенные кадры (after: до FRAME — это просто следующий кадр); запаса
      // меньше кадра — пропускаем кадр, но не после каждого блока
      const share = Math.max(0, spare) / pauses;
      const rest =
        share >= FRAME || Math.random() < share / FRAME
          ? Math.min(wobble(style.pause, style.jitter), Math.max(share + FRAME, 2 * FRAME))
          : 0;
      const next = Math.max(1, Math.round(wobble(style.burst, style.jitter)));
      if (!rest) chained = clock;
      this.after(rest, () => refeeding(deadline, next));
    };

    // рывок не длиннее строки: строка всегда выходит из щели по частям
    const jerk = () => Math.max(1, style.line * (1 - Math.random() * style.jitter));
    let jerks = 0;
    let tick = style.tick;
    const printing = () => {
      if (fresh) {
        refeeding(performance.now() + style.refeed, style.burst);
        return;
      }
      const now = area.scrollTop;
      if (now < end - 1) this.scrollTo(Math.min(end, now + jerk()));
      // дошли или дальше некуда (под zoom прокрутка округляется до пикселя экрана)
      if (area.scrollTop <= now + 0.5) {
        this.recoil();
        return;
      }
      jerks += 1;
      tick = Math.max(style.fastest, tick * style.accel);
      const rest =
        jerks % style.burst === 0 ? wobble((style.pause * tick) / style.tick, style.jitter) : 0;
      this.after(wobble(tick, style.jitter) + rest, printing);
    };

    if (pullSteps) pulling();
    else if (end > area.scrollTop) printing();
    else if (fresh) this.done();
    else this.timer = window.setTimeout(() => this.recoil(), style.tick);
  }

  /** Лёгкая отдача: бумагу тянет назад в щель и отпускает. */
  private recoil() {
    const { style } = this.options;
    if (!style.recoil) {
      this.done();
      return;
    }
    this.paper.style.transform = `translateY(${style.recoil}px)`;
    this.timer = window.setTimeout(() => {
      this.paper.style.transform = '';
      this.timer = window.setTimeout(() => this.done(), style.settle);
    }, style.settle);
  }
}
