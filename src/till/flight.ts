/**
 * Отрыв чека (docs/tz-print.md §4): натяжение, разрыв по зубцам щели, обрывки, падение, новый чек.
 *
 * Здесь только движение: по размеру оторванного куска и окна считаются ключевые кадры
 * для летящего чека, щели и клочков. Траектория считается заново при каждом отрыве
 * со случайными параметрами — каждый раз чуть по-разному. Кадры идут часто и линейно:
 * разгон, вращение и покачивание уже в самих точках.
 */

/** Вариант отрыва: ?tear=1|2|3 (для просмотра и голосования). */
export type TearVariant = 1 | 2 | 3;

export function tearVariant(search: string = window.location.search): TearVariant {
  const value = new URLSearchParams(search).get('tear');
  return value === '2' ? 2 : value === '3' ? 3 : 1;
}

/** Длительности отрыва, мс. Сумма pull + rip + fall не больше 1,6 с (§4). */
export interface TearTiming {
  /** Натяжение: один-два рывка вверх, щель вздрагивает. */
  readonly pull: number;
  /** Разрыв: перекос от одного края и отрыв по зубцам. */
  readonly rip: number;
  /** Падение через экран за край. */
  readonly fall: number;
  /** Через сколько после разрыва из щели начинает выходить исходный чек. */
  readonly refeed: number;
  /** Сколько живёт клочок. */
  readonly scrap: number;
  /** Шаг ключевых кадров. */
  readonly frame: number;
}

/** Где оторванный кусок и окно, в px слоя отрыва. */
export interface TearBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly viewWidth: number;
  readonly viewHeight: number;
}

export interface ScrapPlan {
  readonly left: number;
  readonly top: number;
  readonly size: number;
  /** Многоугольник клочка, clip-path. */
  readonly shape: string;
  readonly delay: number;
  readonly duration: number;
  readonly keyframes: Keyframe[];
}

export interface TearPlan {
  readonly total: number;
  /** Когда вызвать refeed: исходный чек выходит, пока оторванный летит. */
  readonly refeedAt: number;
  readonly fly: Keyframe[];
  readonly slot: Keyframe[];
  readonly slotDuration: number;
  readonly scraps: readonly ScrapPlan[];
}

/** Характер варианта: всё, чем варианты отличаются. Углы в градусах, скорости в px/с. */
interface Character {
  readonly timing: TearTiming;
  /** Рывков натяжения: [min, max]. */
  readonly jerks: readonly [number, number];
  /** Высота рывка натяжения, px. */
  readonly jerk: readonly [number, number];
  /** Перекос при разрыве. */
  readonly skew: readonly [number, number];
  /** Скорость в момент отрыва: вбок (в сторону оторванного края) и вверх. */
  readonly kickX: readonly [number, number];
  readonly kickY: readonly [number, number];
  /** Закрутка после отрыва, °/с. */
  readonly spin: readonly [number, number];
  /** Как быстро гаснет закрутка и снос вбок, с. */
  readonly damping: number;
  /** Покачивание в падении: размах вбок, px; частота, Гц; наклон вслед за сносом, °. */
  readonly sway: readonly [number, number];
  readonly swayRate: readonly [number, number];
  readonly swayTilt: readonly [number, number];
  /** Лист выгибается: наклон к зрителю, °; 0 — плоский. */
  readonly flex: readonly [number, number];
  /** Клочков: [min, max]. */
  readonly scraps: readonly [number, number];
}

/*
 * Длительности для просмотра вариантов; у выбранного варианта переезжают в design tokens.json
 * (timing.tear*), в коде их не останется.
 */
const CHARACTERS: Record<TearVariant, Character> = {
  // рука: тянет вбок и вверх, чек срывается с разгона, падает, покачиваясь всё тише
  1: {
    timing: { pull: 200, rip: 170, fall: 1100, refeed: 90, scrap: 640, frame: 1000 / 40 },
    jerks: [1, 2],
    jerk: [5, 9],
    skew: [5, 8],
    kickX: [140, 260],
    kickY: [380, 520],
    spin: [25, 60],
    damping: 0.55,
    sway: [16, 26],
    swayRate: [1.1, 1.5],
    swayTilt: [5, 9],
    flex: [0, 0],
    scraps: [5, 8],
  },
  // лист: отрыв мягче, чек планирует — широкие качели, наклон следует за сносом, лист гнётся
  2: {
    timing: { pull: 220, rip: 210, fall: 1150, refeed: 90, scrap: 720, frame: 1000 / 40 },
    jerks: [1, 2],
    jerk: [4, 7],
    skew: [4, 6],
    kickX: [50, 120],
    kickY: [200, 300],
    spin: [0, 15],
    damping: 0.8,
    sway: [42, 66],
    swayRate: [0.9, 1.2],
    swayTilt: [12, 18],
    flex: [10, 18],
    scraps: [6, 9],
  },
  // сдёрнули: два резких рывка, короткий разрыв, чек подбрасывает с закруткой, он зависает и кувырком падает
  3: {
    timing: { pull: 250, rip: 120, fall: 1060, refeed: 70, scrap: 560, frame: 1000 / 40 },
    jerks: [2, 2],
    jerk: [6, 10],
    skew: [7, 11],
    kickX: [200, 320],
    kickY: [720, 900],
    spin: [200, 320],
    damping: 1.4,
    sway: [6, 10],
    swayRate: [1.4, 1.8],
    swayTilt: [3, 5],
    flex: [0, 0],
    scraps: [7, 9],
  },
};

export function tearTiming(variant: TearVariant): TearTiming {
  return CHARACTERS[variant].timing;
}

type Random = () => number;

function between([min, max]: readonly [number, number], random: Random): number {
  return min + (max - min) * random();
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Положение листа: сдвиг центра, поворот, наклон к зрителю. */
interface Pose {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly flex: number;
}

function frame(pose: Pose, offset: number): Keyframe {
  const flex = pose.flex ? ` perspective(1200px) rotateX(${round(pose.flex)}deg)` : '';
  return {
    offset: round(offset * 10000) / 10000,
    transform: `translate(${round(pose.x)}px, ${round(pose.y)}px) rotate(${round(pose.angle)}deg)${flex}`,
  };
}

const RAD = Math.PI / 180;

/**
 * Поворот на angle вокруг точки (px, py) относительно центра — как поворот вокруг центра плюс сдвиг.
 * Так весь полёт идёт с одной transform-origin, а разрыв всё равно вращает чек вокруг угла у щели.
 */
function around(px: number, py: number, angle: number): { x: number; y: number } {
  const cos = Math.cos(angle * RAD);
  const sin = Math.sin(angle * RAD);
  return { x: px - (px * cos - py * sin), y: py - (px * sin + py * cos) };
}

/**
 * Ключевые кадры отрыва. side — с какого края рвётся: -1 левый край уходит вверх
 * (чек держится за правый угол у щели и летит влево), 1 — наоборот.
 */
export function planTear(
  variant: TearVariant,
  box: TearBox,
  random: Random = Math.random,
  side: -1 | 1 = random() < 0.5 ? -1 : 1,
): TearPlan {
  const c = CHARACTERS[variant];
  const { pull, rip, fall, refeed, scrap, frame: step } = c.timing;
  const total = pull + rip + fall;
  const at = (ms: number) => ms / total;

  // натяжение: рывок вверх, бумага чуть возвращается, ещё рывок; щель вздрагивает вместе с ней
  const jerks = Math.round(between(c.jerks, random));
  const fly: Keyframe[] = [frame({ x: 0, y: 0, angle: 0, flex: 0 }, 0)];
  const slot: Keyframe[] = [{ offset: 0, transform: 'translateY(0)' }];
  let lift = 0;
  for (let n = 0; n < jerks; n++) {
    const start = (pull * n) / jerks;
    const span = pull / jerks;
    const up = between(c.jerk, random);
    lift -= up;
    fly.push(frame({ x: 0, y: lift, angle: 0, flex: 0 }, at(start + span * 0.3)));
    lift += up * 0.45;
    fly.push(frame({ x: 0, y: lift, angle: 0, flex: 0 }, at(start + span)));
    slot.push({
      offset: round((start + span * 0.3) / pull),
      transform: `translateY(${round(-up * 0.35)}px)`,
    });
    slot.push({
      offset: round((start + span * 0.65) / pull),
      transform: `translateY(${round(up * 0.12)}px)`,
    });
  }
  slot.push({ offset: 1, transform: 'translateY(0)' });

  // разрыв: чек держится за угол у щели и перекашивается от другого края
  const half = { w: box.width / 2, h: box.height / 2 };
  const pivot = { x: -side * half.w, y: half.h };
  const skew = side * between(c.skew, random);
  const ripSteps = Math.max(2, Math.round(rip / step));
  for (let n = 1; n <= ripSteps; n++) {
    const p = n / ripSteps;
    const angle = skew * p * p;
    const shift = around(pivot.x, pivot.y, angle);
    fly.push(frame({ x: shift.x, y: lift + shift.y - 4 * p, angle, flex: 0 }, at(pull + rip * p)));
  }
  const start = around(pivot.x, pivot.y, skew);
  const y0 = lift + start.y - 4;

  // падение: разгон вбок и вверх, закрутка гаснет, покачивание растёт; вниз до края окна к концу
  const vx = side * between(c.kickX, random);
  const vy = -between(c.kickY, random);
  const spin = side * between(c.spin, random);
  const sway = between(c.sway, random);
  const rate = between(c.swayRate, random) * 2 * Math.PI;
  const tilt = between(c.swayTilt, random);
  const flex = between(c.flex, random);
  const phase = random() * 2 * Math.PI;
  const seconds = fall / 1000;
  // за край: верх куска ниже окна с запасом на поворот
  const drop = box.viewHeight - box.top + Math.max(box.width, box.height) * 0.25 + 40;
  const gravity = Math.max(900, (2 * (drop - y0 - vy * seconds)) / (seconds * seconds));
  const fallSteps = Math.max(2, Math.round(fall / step));
  const ease = (t: number) => c.damping * (1 - Math.exp(-t / c.damping));
  for (let n = 1; n <= fallSteps; n++) {
    const t = (n / fallSteps) * seconds;
    const grow = Math.min(1, t / 0.35);
    const swing = Math.sin(rate * t + phase) - Math.sin(phase);
    fly.push(
      frame(
        {
          x: start.x + vx * ease(t) + sway * grow * swing,
          y: y0 + vy * t + (gravity * t * t) / 2,
          angle: skew + spin * ease(t) + tilt * grow * Math.cos(rate * t + phase),
          flex: flex * grow * Math.sin(rate * t * 1.5 + phase),
        },
        at(pull + rip + fall * (n / fallSteps)),
      ),
    );
  }

  // обрывки: вылетают из щели по ходу разрыва, от оторванного края к углу
  const count = Math.round(between(c.scraps, random));
  const scraps: ScrapPlan[] = [];
  const bottom = box.top + box.height;
  for (let n = 0; n < count; n++) {
    const along = (n + random() * 0.8) / count;
    const x = side < 0 ? box.left + along * box.width : box.left + (1 - along) * box.width;
    const delay = pull + rip * Math.min(1, along * 1.1);
    const duration = Math.min(scrap * (0.8 + random() * 0.4), total - delay);
    const size = 6 + random() * 7;
    const sx = (random() * 2 - 1) * 110 + vx * 0.25;
    const sy = -(160 + random() * 200);
    const turn = (random() * 2 - 1) * 540;
    const g = 1400;
    const steps = Math.max(2, Math.round(duration / step));
    const keyframes: Keyframe[] = [];
    for (let s = 0; s <= steps; s++) {
      const p = s / steps;
      const t = (p * duration) / 1000;
      keyframes.push({
        offset: p,
        transform: `translate(${round(sx * t)}px, ${round(sy * t + (g * t * t) / 2)}px) rotate(${round(turn * t)}deg)`,
        opacity: p < 0.6 ? 1 : round(1 - (p - 0.6) / 0.4),
      });
    }
    const corners = 4 + Math.floor(random() * 3);
    const points = Array.from({ length: corners }, (_, i) => {
      const a = (i / corners) * 2 * Math.PI;
      const r = 30 + random() * 20;
      return `${round(50 + r * Math.cos(a))}% ${round(50 + r * Math.sin(a))}%`;
    });
    scraps.push({
      left: x,
      top: bottom - size,
      size,
      shape: `polygon(${points.join(', ')})`,
      delay,
      duration,
      keyframes,
    });
  }

  return {
    total,
    refeedAt: pull + rip + refeed,
    fly,
    slot,
    slotDuration: pull,
    scraps,
  };
}

/** Нижний край оторванного куска: зубцы щели, обратные зубцам нового чека (clip-path). */
export function tornEdge(width: number, height: number, tooth: number, depth: number): string {
  const points = ['0px 0px', `${round(width)}px 0px`];
  const count = Math.max(1, Math.round(width / tooth));
  const w = width / count;
  for (let n = count; n >= 0; n--) {
    points.push(`${round(n * w)}px ${round(height)}px`);
    if (n > 0) points.push(`${round((n - 0.5) * w)}px ${round(height - depth)}px`);
  }
  return `polygon(${points.join(', ')})`;
}
