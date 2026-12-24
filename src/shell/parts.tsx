import type { ButtonHTMLAttributes, ReactNode } from 'react';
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

/** Клавиша: печатает свой кусок на ленту. */
export function Key({ note, children, className, ...rest }: KeyProps) {
  return (
    <button type="button" className={cx('key', className)} {...rest}>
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
