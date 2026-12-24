/**
 * Вымышленное опубликованное содержимое для браузерных тестов: настоящие тексты
 * приходят только из API. Четыре места работы, как в данных сайта, чтобы счётчик «Опыта» шёл до 4.
 */

type Lang = 'ru' | 'en';

export const JOBS = [
  { ru: 'ООО «Четвёртое»', en: 'Fourth LLC', start: '2024-03-01', end: null },
  { ru: 'ООО «Третье»', en: 'Third LLC', start: '2022-01-10', end: '2024-02-28' },
  { ru: 'ООО «Второе»', en: 'Second LLC', start: '2020-05-01', end: '2021-12-31' },
  { ru: 'ООО «Первое»', en: 'First LLC', start: '2019-01-15', end: '2020-04-30' },
] as const;

export function company(index: number, lang: Lang = 'ru'): string {
  const job = JOBS[index];
  if (!job) throw new Error(`no job ${index}`);
  return job[lang];
}

/** long — у первого места 60 достижений: кусок «Опыта» выше области ленты (tz-print §3 п.4). */
export function content(lang: Lang, long = false) {
  const en = lang === 'en';
  return {
    version: 7,
    published_at: '2026-12-20T10:00:00Z',
    lang,
    content: {
      schema: 2,
      profile: {
        name: en ? 'Test Person' : 'Тест Тестов',
        position: en ? 'Python developer' : 'Python-разработчик',
        nickname: 'tester',
        location: en ? 'Testville' : 'Тестоград',
        about: en ? 'About me text' : 'Текст о себе',
        resume_updated_at: '2026-12-20T10:00:00Z',
      },
      contacts: [
        {
          kind: 'telegram',
          value: '@tester',
          url: 'https://t.me/tester',
          label: en ? 'preferred contact method' : 'предпочитаемый способ связи',
        },
        { kind: 'email', value: 'tester@example.com', url: null, label: null },
      ],
      links: [
        { title: 'GitHub', url: 'https://github.com/tester' },
        { title: 'GitLab', url: 'https://gitlab.com/tester' },
        { title: 'LinkedIn', url: 'https://www.linkedin.com/in/tester' },
        { title: 'Telegram', url: 'https://t.me/tester' },
      ],
      jobs: JOBS.map((job, i) => ({
        id: i + 1,
        company: job[lang],
        short_name: job[lang],
        position: en ? `Engineer ${i + 1}` : `Инженер ${i + 1}`,
        start_date: job.start,
        end_date: job.end,
        city: en ? 'Testville' : 'Тестоград',
        website: null,
        industry: null,
        project: en ? `Project ${i + 1}` : `Проект ${i + 1}`,
        items:
          long && i === 0
            ? Array.from({ length: 60 }, (_, k) =>
                en ? `Achievement 1.${k + 1}` : `Достижение 1.${k + 1}`,
              )
            : [en ? `Achievement ${i + 1}` : `Достижение ${i + 1}`],
        extra_projects: null,
        technologies: 'Python, PostgreSQL',
      })),
      skills: [
        { name: 'Python', level: en ? 'advanced' : 'продвинутый' },
        { name: 'PostgreSQL', level: en ? 'advanced' : 'продвинутый' },
      ],
      education: [
        {
          level: en ? 'Higher' : 'Высшее',
          institution: en ? 'Test University' : 'Тестовый университет',
          city: en ? 'Testville' : 'Тестоград',
          degree: en ? 'Engineer' : 'Инженер',
          year: 2018,
        },
      ],
      languages: [
        { name: en ? 'Russian' : 'Русский', level: en ? 'Native' : 'Родной', native: true },
        { name: en ? 'English' : 'Английский', level: 'B1', native: false },
      ],
      achievements: [
        {
          text: en ? 'Hackathon text' : 'Текст хакатона',
          title: en ? 'Hackathon' : 'Хакатон',
          result: en ? 'first place' : 'первое место',
        },
      ],
      board: [
        ...[1, 2, 3, 4, 5, 6].map((n) => ({
          screen: 'home',
          text: en ? `Board line ${n}` : `Строка табло ${n}`,
          source: company(0, lang),
          job_id: 1,
        })),
        ...JOBS.map((job, i) => ({
          screen: 'experience',
          text: en ? `Job line ${i + 1}` : `Строка места ${i + 1}`,
          source: job[lang],
          job_id: i + 1,
        })),
      ],
    },
  };
}
