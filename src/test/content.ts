import type { Lang, Published } from '../api/types';

/** Вымышленное содержимое для тестов: настоящие тексты приходят только из API. */
export function publishedFixture(lang: Lang = 'ru'): Published {
  const en = lang === 'en';
  return {
    version: 3,
    published_at: '2026-12-01T10:00:00Z',
    lang,
    content: {
      schema: 2,
      profile: {
        name: en ? 'Test Person' : 'Тест Тестов',
        position: en ? 'Test engineer' : 'Инженер-тестировщик',
        nickname: 'tester',
        location: en ? 'Testville' : 'Тестоград',
        about: en ? 'About' : 'О себе',
        resume_updated_at: '2026-12-01T10:00:00Z',
      },
      contacts: [],
      links: [{ title: 'GitHub', url: 'https://example.com/tester' }],
      jobs: [
        {
          id: 1,
          company: en ? 'Example LLC' : 'ООО «Пример»',
          short_name: 'Пример',
          position: en ? 'Engineer' : 'Инженер',
          start_date: '2024-01-01',
          end_date: '2025-06-30',
          city: en ? 'Testville' : 'Тестоград',
          website: null,
          industry: null,
          project: en ? 'Project' : 'Проект',
          items: [],
          extra_projects: null,
          technologies: 'TypeScript',
        },
      ],
      skills: [],
      education: [],
      languages: [],
      achievements: [],
      board: [
        {
          screen: 'home',
          text: en ? 'First line' : 'Первая строка',
          source: en ? 'Example LLC' : 'ООО «Пример»',
          job_id: 1,
        },
      ],
    },
  };
}
