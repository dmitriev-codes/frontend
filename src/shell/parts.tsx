import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { displayClass, type DisplayScreen } from '../design';
import { useI18n } from './i18n';

function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

interface DisplayProps {
  readonly text: string;
  /** Подпись под строкой: «ООО «СКОП», 2026 – сейчас». */
  readonly source?: ReactNode;
  /** Шкала кеглей из tokens.json; «experience» ставит табло ниже. */
  readonly scale?: DisplayScreen;
  /** aria-live для строк, которые меняются сами. */
  readonly live?: boolean;
}

/** Табло: одна строка, кегль по длине. */
export function Display({ text, source, scale = 'home', live }: DisplayProps) {
  return (
    <div
      className={cx('display', scale === 'experience' && 'low')}
      aria-live={live ? 'polite' : undefined}
    >
      <p className={cx('display-line', displayClass(text, scale))}>{text}</p>
      {source ? <div className="display-source">{source}</div> : null}
    </div>
  );
}

/** Строка под табло: слева и справа. */
export function Status({ left, right }: { readonly left: ReactNode; readonly right?: ReactNode }) {
  return (
    <div className="status">
      <span>{left}</span>
      {right ?? null}
    </div>
  );
}

/** Сетка клавиш, три в ряд. */
export function Keys({
  children,
  label,
}: {
  readonly children: ReactNode;
  readonly label: string;
}) {
  return (
    <div className="keys" role="group" aria-label={label}>
      {children}
    </div>
  );
}

type KeyProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Мелкая подпись справа: счётчик «1/4», ход сборки «3/7». */
  readonly note?: ReactNode;
};

/** Палец ушёл дальше этого (px) — это прокрутка или промах, а не нажатие. */
const SLIP = 10;

/**
 * Клавиша: печатает свой кусок на ленту. Касание, при котором палец съехал, не нажимает её:
 * случайное нажатие при прокрутке ленты не срабатывает (docs/tz-mobile.md §8).
 */
export function Key({ note, children, className, onClick, ...rest }: KeyProps) {
  const start = useRef<{ x: number; y: number; slipped: boolean } | null>(null);
  return (
    <button
      type="button"
      className={cx('key', className)}
      {...rest}
      onPointerDown={(event) => {
        start.current =
          event.pointerType === 'mouse'
            ? null
            : { x: event.clientX, y: event.clientY, slipped: false };
      }}
      onPointerMove={(event) => {
        const touch = start.current;
        if (touch && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > SLIP) {
          touch.slipped = true;
        }
      }}
      onPointerCancel={() => {
        if (start.current) start.current.slipped = true;
      }}
      onClick={(event) => {
        const slipped = start.current?.slipped;
        start.current = null;
        if (!slipped) onClick?.(event);
      }}
    >
      {note === undefined ? children : <span>{children}</span>}
      {note === undefined ? null : <small>{note}</small>}
    </button>
  );
}

/** Клавиша языка в шапке: текущий язык залит, нажатие переключает на другой. */
export function LangKey() {
  const { lang, setLang, t } = useI18n();
  const next = lang === 'ru' ? 'en' : 'ru';
  return (
    <button
      type="button"
      className="lang"
      lang={next}
      aria-label={t('key.lang.label')}
      onClick={() => setLang(next)}
    >
      <span className={lang === 'ru' ? 'on' : undefined}>RU</span>
      <span className={lang === 'en' ? 'on' : undefined}>EN</span>
    </button>
  );
}
