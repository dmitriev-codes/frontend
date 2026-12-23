# ADR 0001: Стек фронтенда и подключение репозитория `design`

- **Статус:** Принято (этап 1)
- **Дата:** 2026-12-23

## Контекст

Фронтенд сайта Данила Дмитриева должен строго следовать макетам, шрифтам, токенам и иконкам из отдельного репозитория `design` (источник правды по разделу 3 и разделу 8 ТЗ). На этапе 1 собирается пустой каркас с линтерами, проверкой типов, тестами, Docker-образом и CI; вёрстка экранов и подключение графических ассетов запланированы на этап 4.

## Решение

### 1. Стек каркаса

- **Сборка и dev-сервер:** Vite 6 + React 19 + TypeScript (режим `strict`, плюс `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`).
- **Среда выполнения:** Node.js 22 и `npm` с зафиксированным `package-lock.json` (`npm ci`).
- **Качество кода:** ESLint 9 (flat config, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-config-prettier`), Prettier 3, `tsc --noEmit`.
- **Тесты:** Vitest + React Testing Library + `jsdom`.
- **Контейнеризация:** multi-stage `Dockerfile` (`node:22-alpine` -> `nginx:1.27-alpine`), раздача статики на порту 80 с SPA fallback `try_files $uri $uri/ /index.html`.
- **Конфигурация окружения:** адреса API и сайта передаются через `VITE_API_URL` и `VITE_SITE_URL` (`src/config.ts`), домен в код не зашивается.

### 2. Как будет подключаться `design` на этапе 4

Репозиторий `design` (`dmitriev-codes/design`) будет подключаться как **git submodule** в каталог `design/` внутри `frontend`, зафиксированный на конкретном коммите.

При сборке Vite:

- `design/tokens/tokens.css`, `design/fonts/fonts.css` и `design/styleguide/kassa.css` импортируются напрямую из подмодуля без копирования и ручных правок; шрифт `Kassa Zero` остаётся первым в стеке (согласно `fonts.css` и разделу 8 ТЗ).
- `design/tokens/tokens.json` импортируется в TypeScript для таймингов (`rotate`, `tear`, `pdfStep`) и брейкпоинтов.
- `design/icons/ui/*.svg` импортируются как статические ассеты/SVG, сохраняя `currentColor`.
- Корневые файлы из `design/icons/` (кроме `ui/` и `head.html`) и `design/img/og.png` копируются в итоговый `dist/` шагом сборки Vite, а мета-теги из `design/icons/head.html` включаются в `index.html`.
- Тяжёлые превью-экраны `design/screens/` не попадают в бандл.
- В CI (`actions/checkout`) и `Dockerfile` подмодуль подтягивается явно (`submodules: true`), что гарантирует воспроизводимую сборку.

### Рассмотренные альтернативы

1. **Ручное копирование файлов из `design` в `frontend/src`:** проще при `git clone`, но создаёт риск расхождения с источником правды и дублирует бинарные шрифты/иконки в истории `frontend`.
2. **Публикация `design` как npm-пакета:** требует отдельного CI и реестра пакетов, что избыточно для первой версии.

## Последствия

- На этапе 1 `design` ещё не подключён (шрифты, токены, иконки и стили деталей не импортируются — зафиксировано в разделе «Что не сделано» отчёта PR).
- На этапе 4 добавление подмодуля `design` гарантирует, что правки дизайна делаются только в репозитории `design` и обновляются в `frontend` явным сдвигом коммита подмодуля.
