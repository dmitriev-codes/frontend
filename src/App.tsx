import { getAppConfig } from './config';

export function App() {
  const { apiUrl, siteUrl } = getAppConfig();

  return (
    <main data-api-url={apiUrl} data-site-url={siteUrl || undefined}>
      <h1>Сайт-визитка</h1>
      <p>Каркас приложения готов. Экраны появятся на следующем этапе.</p>
    </main>
  );
}
