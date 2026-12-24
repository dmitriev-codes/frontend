# frontend

Фронтенд сайта Данила Дмитриева (React + TypeScript + Vite).

## Запуск одной командой

Весь стек (frontend, backend, nginx, базы) поднимается одной командой из соседнего репозитория [`infra`](../infra):

```sh
cd ../infra && make up
```

После запуска сайт доступен на `http://localhost:8080`.

## Локальная разработка

Требуется Node.js 22+ и npm. Макеты, шрифты и стили лежат в подмодуле `design`:

```sh
git submodule update --init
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

## Выкладка

В PR GitHub Actions проверяет код, собирает образ `linux/amd64` и проверяет конфигурацию nginx (`nginx -t`). Публикации и подключения к серверу в PR нет.

После зелёных проверок в `main` job `publish` публикует `ghcr.io/dmitriev-codes/frontend` с тегами полного SHA коммита и `latest`. Вход в GHCR — через `GITHUB_TOKEN` с правом `packages: write`. Чтобы сервер мог скачать образ, пакет GHCR должен быть публичным. Сборка читает необязательные переменные репозитория `VITE_API_URL` (по умолчанию `/api`) и `VITE_SITE_URL` (по умолчанию пусто), домен в код не записывается. Эти значения попадают в браузер: секреты сюда не передавать.

В окружении GitHub `production` нужны переменные `DEPLOY_HOST`, `DEPLOY_USER` и секреты `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`. Job `deploy` вызывает на сервере `/opt/personal-site/bin/deploy frontend <sha>`; скрипт ставит репозиторий `infra`. Значения секретов в лог не выводятся, хост проверяется по `known_hosts`.

Как проверить: в Actions для коммита в `main` зелёные `publish` и `deploy`, в Packages есть образ с тегом коммита, главная страница открывается по HTTPS.

## Печать и отрыв чека

Чек печатается через закреплённую щель: кусок выходит из неё рывками, прокрутка ленты протягивает бумагу через щель, «Оторвать чек» рвёт видимый чек и выбрасывает его. Решения и варианты — в [ADR 0008](docs/adr/0008-paper-feed.md).

Все длительности берутся из `design/tokens/tokens.json` → `timing`: ключи `feed*` (подача, протяжка остатка, повторная подача) и `tear*` (шаги отрыва). В коде чисел нет.

## Архитектурные решения

- [ADR 0001: Стек фронтенда и способ подключения `design`](docs/adr/0001-stack-and-design.md)
- [ADR 0002: Публикация и выкладка](docs/adr/0002-deployment.md)
- [ADR 0003: Каркас кассы, данные и язык](docs/adr/0003-shell-and-i18n.md)
- [ADR 0004: Экраны «Опыт», «Резюме», «Написать»](docs/adr/0004-screens.md)
- [ADR 0005: Сборка PDF и JSON на экране «Резюме»](docs/adr/0005-resume-pdf.md)
- [ADR 0008: Подача бумаги через щель](docs/adr/0008-paper-feed.md)
