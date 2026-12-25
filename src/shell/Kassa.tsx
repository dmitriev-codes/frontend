import { type ReactNode, type Ref } from 'react';
import { useContent } from '../api/content';
import { getAppConfig } from '../config';
import { Feed, type FeedHandle } from './Feed';
import { useI18n } from './i18n';
import { LangKey } from './parts';

interface Props {
  /** Табло и строка под ним (.app-display, .app-status). */
  readonly board: ReactNode;
  /** Клавиатура. */
  readonly controls: ReactNode;
  /** Лента: <Tape> с кусками <Piece>. */
  readonly tape: ReactNode;
  /** Подача всего, что на ленте, закончилась: принтер берёт следующий кусок. */
  readonly onFed?: () => void;
  readonly feed?: Ref<FeedHandle>;
  /** «Оторвать чек» в шапке перед RU/EN — на телефоне на боку; иначе он под табло (board). */
  readonly tear?: ReactNode;
}

/**
 * Касса: адрес и RU/EN, табло, клавиатура и ссылки слева, принтер с лентой справа.
 * Раскладка по ширине окна — в styles/app.css, низ и телефон на боку — в till/till.css.
 */
export function Kassa({ board, controls, tape, onFed, feed, tear }: Props) {
  const { t } = useI18n();
  // принтер после загрузки — новый элемент, а не сдвиг старого: «печать» сменяется чеком без прыжка (CLS)
  const printed = useContent().state.status;

  return (
    <div className="kassa app">
      <a className="app-skip" href="#receipt">
        {t('skip')}
      </a>
      <div className="app-side">
        <header className="app-host" data-head>
          <span>{window.location.host}</span>
          {tear}
          <LangKey />
        </header>
        <main className="app-panel" tabIndex={-1}>
          {board}
          <div className="app-controls" data-panel>
            {controls}
          </div>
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
        <Feed onIdle={onFed} handle={feed}>
          {tape}
        </Feed>
        <div className="slot" data-slot />
      </section>
    </div>
  );
}

/** Ссылки наружу: первой «Резюме» — PDF на языке сайта, дальше из данных. */
function Links() {
  const { t, lang } = useI18n();
  const { state } = useContent();
  const links = state.status === 'ready' ? state.published.content.links : [];
  const { apiUrl } = getAppConfig();
  return (
    <nav className="app-links links" aria-label={t('links.label')}>
      <a className="link" href={`${apiUrl}/cv.pdf?lang=${lang}`} target="_blank" rel="noopener">
        {t('links.resume')}
      </a>
      {links.map((link) => (
        <a key={link.url} className="link" href={link.url} target="_blank" rel="me noopener">
          {link.title}
        </a>
      ))}
    </nav>
  );
}
