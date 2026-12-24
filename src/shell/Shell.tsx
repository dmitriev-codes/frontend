import '../design';
import '../styles/app.css';
import { useEffect } from 'react';
import { ContentProvider } from '../api/ContentProvider';
import { useContent } from '../api/content';
import { getAppConfig } from '../config';
import { useI18n, type MessageKey } from './i18n';
import { LangProvider } from './LangProvider';
import { Till } from '../till/Till';
import { useRouter } from './routerContext';
import { Router } from './Router';

const SECTION_TITLES: Readonly<Record<string, MessageKey>> = {
  '/experience': 'exp.title',
  '/resume': 'resume.title',
  '/contact': 'contact.title',
};

/** Заголовок вкладки: раздел и имя из опубликованного содержимого, пока оно грузится — имя из словаря. */
function DocumentTitle() {
  const { path } = useRouter();
  const { t } = useI18n();
  const { state } = useContent();
  const name = state.status === 'ready' ? state.published.content.profile.name : t('site.name');
  const section = path === '/' ? '' : t(SECTION_TITLES[path] ?? 'notFound.title');
  useEffect(() => {
    const title = [section, name].filter(Boolean).join(' — ');
    if (title) document.title = title;
  }, [section, name]);
  return null;
}

function WithLang() {
  const { lang } = useI18n();
  const { apiUrl } = getAppConfig();
  return (
    <ContentProvider apiUrl={apiUrl} lang={lang}>
      <DocumentTitle />
      <Till />
    </ContentProvider>
  );
}

export function Shell() {
  return (
    <LangProvider>
      <Router>
        <WithLang />
      </Router>
    </LangProvider>
  );
}
