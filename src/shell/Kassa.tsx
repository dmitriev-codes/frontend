import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useContent } from '../api/content';
import { useI18n } from './i18n';
import { LangKey } from './parts';
import { KassaContext, type FieldColor } from './kassaContext';

interface Props {
  /** Табло: строка и подпись или крупный знак, как у 404. */
  readonly display?: ReactNode;
  /** Строка под табло (счётчик и «Дальше», заголовок раздела). */
  readonly status?: ReactNode;
  /** Клавиши под табло; на телефоне стоят над лентой. */
  readonly controls?: ReactNode;
  /** Клавиши под controls; на телефоне стоят под чеком и прилипают к низу экрана поверх него. */
  readonly footer?: ReactNode;
  /** Чек: <Tape> с кусками <Piece>. */
  readonly tape: ReactNode;
  /** Подпись справа от адреса сайта, видна только на телефоне («Опыт: 5 лет 4 месяца»). */
  readonly title?: ReactNode;
  /** Класс корня для правил экрана, например скрыть .app-display на телефоне. */
  readonly className?: string;
  readonly field?: FieldColor;
}

/**
 * Общий каркас экрана: табло и клавиши слева, принтер с чеком справа.
 * На телефоне столбиком: адрес, табло, строка, ссылки, controls, чек, footer снизу.
 * Прокручивается вся страница, левая часть на компьютере стоит на месте и прижата к низу,
 * как на макетах design; короткий чек стоит на щели внизу, длинный оторван снизу, как на макетах screens.
 */
export function Kassa({
  display,
  status,
  controls,
  footer,
  tape,
  title,
  className,
  field = 'green',
}: Props) {
  const { t } = useI18n();
  const [tears, setTears] = useState(0);
  const tear = useCallback(() => setTears((value) => value + 1), []);
  const value = useMemo(() => ({ tears, tear }), [tears, tear]);
  // принтер после загрузки — новый элемент, а не сдвиг старого: «печать» сменяется чеком без прыжка (CLS)
  const printed = `${tears}-${useContent().state.status}`;

  useEffect(() => {
    const root = document.documentElement;
    if (field === 'green') delete root.dataset.field;
    else root.dataset.field = field;
  }, [field]);

  return (
    <KassaContext.Provider value={value}>
      <div className={className ? `kassa app ${className}` : 'kassa app'}>
        <a className="app-skip" href="#receipt">
          {t('skip')}
        </a>
        <div className="app-side">
          <header className="app-host">
            <span>{window.location.host}</span>
            <LangKey />
            {title ? <span className="app-title">{title}</span> : null}
          </header>
          <main className="app-panel" tabIndex={-1}>
            {display ? <div className="app-display">{display}</div> : null}
            {status ? <div className="app-status">{status}</div> : null}
            {controls ? <div className="app-controls">{controls}</div> : null}
            {footer ? <div className="app-footer">{footer}</div> : null}
            <Links />
          </main>
        </div>
        <section
          className="app-printer"
          id="receipt"
          aria-label={t('receipt.label')}
          tabIndex={-1}
          key={printed}
        >
          <div className="app-tape">{tape}</div>
          <div className="slot" />
        </section>
      </div>
    </KassaContext.Provider>
  );
}

function Links() {
  const { t } = useI18n();
  const { state } = useContent();
  const links = state.status === 'ready' ? state.published.content.links : [];
  return (
    <nav className="app-links links" aria-label={t('links.label')}>
      {links.map((link) => (
        <a key={link.url} className="link" href={link.url} rel="me noopener">
          {link.title}
        </a>
      ))}
    </nav>
  );
}
