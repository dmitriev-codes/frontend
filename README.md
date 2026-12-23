# frontend

Фронтенд сайта-визитки (React + TypeScript + Vite).

## Запуск одной командой

Весь стек (frontend, backend, nginx, базы) поднимается одной командой из соседнего репозитория [`infra`](../infra):

```sh
cd ../infra && make up
```

После запуска сайт доступен на `http://localhost:8080`.

## Локальная разработка

Требуется Node.js 22+ и npm.

```sh
cp .env.example .env
npm ci
npm run dev
```

Переменные окружения (домен не зашит в код):

- `VITE_API_URL` — базовый URL API (по умолчанию `/api`).
- `VITE_SITE_URL` — публичный URL сайта без завершающего слэша (задаётся под окружение).

## Проверки и тесты

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

## Docker

Multi-stage сборка (`node:22-alpine` -> `nginx:1.27-alpine`), статика отдаётся на порту `80` с SPA fallback на `index.html`:

```sh
docker build -t personal-site-frontend .
docker run --rm -p 8080:80 personal-site-frontend
```

## Архитектурные решения

- [ADR 0001: Стек фронтенда и способ подключения `design`](docs/adr/0001-stack-and-design.md)
