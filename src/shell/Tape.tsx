import type { ReactNode } from 'react';

function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

/**
 * Лента чека, как на макетах screens: оторванный край сверху, бумага уходит в щель.
 * feed — сдвиг всей ленты, когда пришёл новый кусок; end — чек оторван снизу: через сколько мс
 * показать нижний край (когда допечатан последний кусок).
 */
export function Tape({
  children,
  feed,
  end,
}: {
  readonly children: ReactNode;
  readonly feed?: boolean;
  readonly end?: number;
}) {
  return (
    <div className={cx('tape', feed && 'feed')}>
      <div className="teeth" />
      <div className="tape-paper">{children}</div>
      {end ? <div className="teeth down" style={{ animationDelay: `${end}ms` }} /> : null}
    </div>
  );
}

/**
 * Кусок ленты, выезжает рывками при появлении. head — шапка (1,5 с), step — короткая строка.
 * Перепечатать кусок — сменить его key. delay — через сколько мс после появления ленты начать печать.
 */
export function Piece({
  children,
  head,
  step,
  id,
  delay,
}: {
  readonly children: ReactNode;
  readonly head?: boolean;
  readonly step?: boolean;
  readonly id?: string;
  readonly delay?: number;
}) {
  return (
    <section
      className={cx('piece', head && 'head', step && 'step')}
      id={id}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div>{children}</div>
    </section>
  );
}

/** Шапка чека: знак, имя, должность. small — меньший знак внутренних экранов. */
export function Wordmark({
  nickname,
  name,
  role,
  small,
}: {
  readonly nickname: string;
  readonly name: string;
  readonly role: string;
  readonly small?: boolean;
}) {
  return (
    <>
      <p className={cx('wordmark', small && 'small')} aria-hidden="true">
        {nickname}
      </p>
      <h1 className="name">{name}</h1>
      <div className="role">{role}</div>
    </>
  );
}

/** Пунктир; double — двойная черта, закрывает блок. */
export function Rule({ double }: { readonly double?: boolean }) {
  return <div className={cx('rule', double && 'double')} role="presentation" />;
}

/** Строка чека: слева и справа. kind: title, head (первая строка куска), total, label. */
export function Row({
  left,
  right,
  kind,
}: {
  readonly left: ReactNode;
  readonly right?: ReactNode;
  readonly kind?: 'title' | 'head' | 'total' | 'label';
}) {
  return (
    <div className={cx('row', kind)}>
      <span>{left}</span>
      {right === undefined ? null : <span>{right}</span>}
    </div>
  );
}

/** Строка, где длинное название переносится под дату: дата справа. */
export function Line({
  children,
  aside,
}: {
  readonly children: ReactNode;
  readonly aside: ReactNode;
}) {
  return (
    <div className="line">
      <span>{aside}</span>
      {children}
    </div>
  );
}

/** Название компании крупно. */
export function Company({ children }: { readonly children: ReactNode }) {
  return <h2 className="company">{children}</h2>;
}

/** Абзац обычным регистром. */
export function Text({ children }: { readonly children: ReactNode }) {
  return <p className="text">{children}</p>;
}

/** Пункт с номером. */
export function Item({ n, children }: { readonly n: number; readonly children: ReactNode }) {
  return (
    <div className="item">
      <span>{n}</span>
      <span>{children}</span>
    </div>
  );
}
