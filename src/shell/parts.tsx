import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { displayClass, type DisplayScreen } from '../design';
import { AppLink } from './AppLink';
import { useI18n } from './i18n';
import { SECTIONS, useKassa, type SectionId } from './kassaContext';
import { useRouter } from './routerContext';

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

/** «Дальше» справа в строке под табло. */
export function NextButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { t } = useI18n();
  return (
    <button type="button" className="next" {...props}>
      {t('status.next')}
    </button>
  );
}

/** Сетка клавиш, три в ряд; list — столбик (места работы). */
export function Keys({
  children,
  list,
  wait,
  label,
}: {
  readonly children: ReactNode;
  readonly list?: boolean;
  readonly wait?: boolean;
  readonly label?: string;
}) {
  return (
    <div className={cx('keys', list && 'list', wait && 'wait')} role="group" aria-label={label}>
      {children}
    </div>
  );
}

type KeyProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Нажата: опущена и чёрная, пока её кусок ленты на виду. */
  readonly on?: boolean;
  /** Мелкая подпись справа (даты места работы). */
  readonly note?: ReactNode;
};

/** Клавиша-кнопка: печатает кусок чека. */
export function Key({ on, note, children, className, ...rest }: KeyProps) {
  return (
    <button type="button" className={cx('key', on && 'on', className)} aria-pressed={on} {...rest}>
      {note === undefined ? children : <span>{children}</span>}
      {note === undefined ? null : <small>{note}</small>}
    </button>
  );
}

/** Клавиша-ссылка на раздел. */
export function KeyLink({ to, children }: { readonly to: string; readonly children: ReactNode }) {
  return (
    <AppLink className="key" to={to}>
      {children}
    </AppLink>
  );
}

/** «Оторвать»: чек печатается заново с шапки. */
export function CutKey() {
  const { t } = useI18n();
  const { tear } = useKassa();
  return (
    <button type="button" className="key cut" onClick={tear}>
      {t('key.cut')}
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

/** Клавиши всех разделов, кроме текущего (главная, 404). */
export function SectionKeys({
  except,
  children,
}: {
  readonly except?: SectionId;
  readonly children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Keys label={t('nav.label')}>
      {SECTIONS.filter((section) => section.id !== except).map((section) => (
        <KeyLink key={section.id} to={section.path}>
          {t(section.label)}
        </KeyLink>
      ))}
      {children}
    </Keys>
  );
}

/** Строка разделов на внутренних экранах; текущий раздел подсвечен. */
export function Nav() {
  const { t } = useI18n();
  const { path } = useRouter();
  return (
    <nav className="nav" aria-label={t('nav.label')}>
      {SECTIONS.map((section) => {
        const current = section.path === path;
        return (
          <AppLink
            key={section.id}
            to={section.path}
            className={cx('nav-key', current && 'on')}
            aria-current={current ? 'page' : undefined}
          >
            {t(section.label)}
          </AppLink>
        );
      })}
    </nav>
  );
}
