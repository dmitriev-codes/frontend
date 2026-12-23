/** Снимок опубликованного содержимого: форма ответа GET /content (backend app/content/snapshot.py). */

export type Lang = 'ru' | 'en';

export interface Profile {
  readonly name: string;
  readonly position: string;
  readonly nickname: string;
  readonly location: string;
  readonly about: string;
  readonly resume_updated_at: string;
}

export interface Contact {
  readonly kind: 'telegram' | 'email';
  readonly value: string;
  readonly url: string | null;
  readonly label: string | null;
}

export interface Link {
  readonly title: string;
  readonly url: string;
}

export interface Job {
  readonly id: number;
  readonly company: string;
  readonly short_name: string;
  readonly position: string;
  /** ГГГГ-ММ-ДД */
  readonly start_date: string;
  /** ГГГГ-ММ-ДД или null, если работа идёт сейчас */
  readonly end_date: string | null;
  readonly city: string;
  readonly website: string | null;
  readonly industry: string | null;
  readonly project: string;
  readonly items: readonly string[];
  readonly extra_projects: string | null;
  readonly technologies: string;
}

export interface Skill {
  readonly name: string;
  readonly level: string;
}

export interface Education {
  readonly level: string;
  readonly institution: string;
  readonly city: string;
  readonly degree: string;
  readonly year: number | null;
}

export interface Language {
  readonly name: string;
  readonly level: string;
  readonly native: boolean;
}

export interface Achievement {
  readonly text: string;
  readonly title: string;
  readonly result: string;
}

export interface BoardLine {
  readonly screen: 'home' | 'experience' | (string & {});
  readonly text: string;
  readonly source: string;
  readonly job_id: number | null;
}

export interface Content {
  readonly schema: number;
  readonly profile: Profile;
  readonly contacts: readonly Contact[];
  readonly links: readonly Link[];
  readonly jobs: readonly Job[];
  readonly skills: readonly Skill[];
  readonly education: readonly Education[];
  readonly languages: readonly Language[];
  readonly achievements: readonly Achievement[];
  readonly board: readonly BoardLine[];
}

export interface Published {
  readonly version: number;
  readonly published_at: string;
  /** Фактический язык данных; старые версии без него считаются русскими. */
  readonly lang: Lang;
  readonly content: Content;
}
