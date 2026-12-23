import '../design';
import '../styles/app.css';
import { ContentProvider } from '../api/ContentProvider';
import { getAppConfig } from '../config';
import { useI18n } from './i18n';
import { LangProvider } from './LangProvider';
import { useRouter } from './routerContext';
import { Router } from './Router';
import { collectScreens, resolveScreen, type Screen } from './screens';

const screens = collectScreens(
  import.meta.glob<{ screen?: Screen }>('../screens/*/index.ts', { eager: true }),
);

function CurrentScreen() {
  const { path } = useRouter();
  const Component = resolveScreen(screens, path)?.component;
  return Component ? <Component /> : null;
}

function WithLang() {
  const { lang } = useI18n();
  const { apiUrl } = getAppConfig();
  return (
    <ContentProvider apiUrl={apiUrl} lang={lang}>
      <CurrentScreen />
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
