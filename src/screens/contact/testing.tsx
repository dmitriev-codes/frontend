import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ContentContext } from '../../api/content';
import type { Content, Job, Lang } from '../../api/types';
import { LANG_STORAGE_KEY } from '../../shell/i18n';
import { LangProvider } from '../../shell/LangProvider';
import { Router } from '../../shell/Router';

/** Данные для тестов экранов: форма как у GET /content, тексты условные. */
export function makeJob(id: number, overrides: Partial<Job> = {}): Job {
  return {
    id,
    company: `Компания ${id}`,
    short_name: `К${id}`,
    position: 'Python-разработчик',
    start_date: `20${10 + id}-01-01`,
    end_date: `20${11 + id}-06-01`,
    city: 'Москва',
    website: null,
    industry: null,
    project: `Проект ${id}`,
    items: [`Пункт ${id}.1`, `Пункт ${id}.2`],
    extra_projects: null,
    technologies: 'Python, PostgreSQL',
    ...overrides,
  };
}

export function makeContent(overrides: Partial<Content> = {}): Content {
  return {
    schema: 2,
    profile: {
      name: 'Данил Дмитриев',
      position: 'Python-разработчик',
      nickname: 'senss',
      location: 'Москва',
      about: 'Абзац о себе.\n\nЧто делаю:\n- первое\n- второе\n\nПоследний абзац.',
      resume_updated_at: '2026-12-22T21:20:00+03:00',
    },
    contacts: [
      {
        kind: 'telegram',
        value: '@dmitriev_work',
        url: 'https://t.me/dmitriev_work',
        label: 'предпочитаемый способ связи',
      },
      {
        kind: 'email',
        value: 'work.danil.dmitriev@gmail.com',
        url: 'mailto:work.danil.dmitriev@gmail.com',
        label: null,
      },
    ],
    links: [{ title: 'Telegram', url: 'https://t.me/dmitriev_work' }],
    jobs: [1, 2, 3, 4].map((id) => makeJob(id)),
    skills: [
      { name: 'Python', level: 'Продвинутый уровень' },
      { name: 'Redis', level: 'Продвинутый уровень' },
      { name: 'Kafka', level: 'Средний уровень' },
    ],
    education: [
      {
        level: 'Высшее',
        institution: 'Казанский федеральный университет',
        city: 'Казань',
        degree: 'бакалавр',
        year: 2025,
      },
    ],
    languages: [
      { name: 'Русский', level: 'Родной', native: true },
      { name: 'Английский', level: 'B1 — Средний', native: false },
    ],
    achievements: [{ text: '2 место на хакатоне', title: 'AGORA HACK 2022', result: '2 место' }],
    board: [
      {
        screen: 'experience',
        text: 'Строка табло первого места',
        source: 'К1, 2011 – 2012',
        job_id: 1,
      },
    ],
    ...overrides,
  };
}

export function renderScreen(ui: ReactElement, content: Content | null, lang: Lang = 'ru') {
  window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  const value = {
    state: content
      ? ({
          status: 'ready',
          published: { version: 1, published_at: '2026-12-22', lang, content },
        } as const)
      : ({ status: 'loading' } as const),
    retry: () => {},
  };
  return render(
    <LangProvider>
      <Router>
        <ContentContext.Provider value={value}>{ui}</ContentContext.Provider>
      </Router>
    </LangProvider>,
  );
}
