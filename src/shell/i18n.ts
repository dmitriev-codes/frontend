import { createContext, useContext } from 'react';
import type { Lang } from '../api/types';

/**
 * Подписи интерфейса: клавиши, заголовки чеков, заглушки.
 * Тексты о Даниле сюда не попадают — они приходят из API на нужном языке.
 */
const ru = {
  'section.home': 'Касса',
  'section.experience': 'Опыт',
  'section.resume': 'Резюме',
  'section.contact': 'Написать',
  'nav.label': 'Разделы',
  'links.label': 'Ссылки',
  'key.cut': 'Оторвать',
  'key.lang.label': 'Switch to English',
  'status.next': 'Дальше',
  'receipt.title': 'Кассовый чек',
  'receipt.sale': 'приход',
  'receipt.refusal': 'отказ',
  'receipt.total': 'Итог',
  'receipt.printing': 'Печать…',
  'receipt.error': 'Нет связи с сервером',
  'receipt.errorCode': 'Код',
  'receipt.empty': 'Чек пуст',
  'receipt.emptyText': 'Содержимое ещё не опубликовано',
  'receipt.retry': 'Повторить',
  'receipt.label': 'Чек',
  'date.now': 'н. в.',
  'notFound.title': 'Страница не найдена',
  'notFound.page': 'Страница',
  'notFound.found': 'не найдена',
  'notFound.home': 'На главную',
  skip: 'К содержимому',
  'exp.title': 'Опыт',
  'exp.total': 'Опыт работы',
  'exp.updated': 'Резюме обновлено',
  'exp.project': 'Проект',
  'exp.items': 'Обязанности и достижения',
  'exp.tech': 'Технологии',
  'contact.title': 'Написать',
  'contact.email': 'Почта',
  'contact.telegram': 'Telegram',
  'contact.call': 'Созвон',
  'contact.full': 'Резюме целиком',
  'contact.qr': 'QR-код:',
  'resume.title': 'Резюме',
  'resume.format': 'PDF, A4',
  'resume.pdf': 'Собрать PDF',
  'resume.skills': 'Навыки',
  'resume.about': 'Обо мне',
  'resume.json': 'JSON',
  'resume.experience': 'Опыт',
  'resume.updated': 'Обновлено',
  'resume.updatedLong': 'Резюме обновлено',
  'resume.education': 'Образование',
  'resume.api': 'Резюме как API',
  'resume.answer': 'Ответ',
} as const;

export type MessageKey = keyof typeof ru;
export type Dictionary = Readonly<Record<MessageKey, string>>;

const en: Dictionary = {
  'section.home': 'Till',
  'section.experience': 'Experience',
  'section.resume': 'Resume',
  'section.contact': 'Contact',
  'nav.label': 'Sections',
  'links.label': 'Links',
  'key.cut': 'Tear off',
  'key.lang.label': 'Переключить на русский',
  'status.next': 'Next',
  'receipt.title': 'Sales receipt',
  'receipt.sale': 'sale',
  'receipt.refusal': 'declined',
  'receipt.total': 'Total',
  'receipt.printing': 'Printing…',
  'receipt.error': 'No connection to the server',
  'receipt.errorCode': 'Code',
  'receipt.empty': 'Receipt is empty',
  'receipt.emptyText': 'Content has not been published yet',
  'receipt.retry': 'Retry',
  'receipt.label': 'Receipt',
  'date.now': 'now',
  'notFound.title': 'Page not found',
  'notFound.page': 'Page',
  'notFound.found': 'not found',
  'notFound.home': 'To the till',
  skip: 'Skip to content',
  'exp.title': 'Experience',
  'exp.total': 'Work experience',
  'exp.updated': 'Resume updated',
  'exp.project': 'Project',
  'exp.items': 'Responsibilities and achievements',
  'exp.tech': 'Technologies',
  'contact.title': 'Contact',
  'contact.email': 'Email',
  'contact.telegram': 'Telegram',
  'contact.call': 'Call',
  'contact.full': 'Full resume',
  'contact.qr': 'QR code:',
  'resume.title': 'Resume',
  'resume.format': 'PDF, A4',
  'resume.pdf': 'Build PDF',
  'resume.skills': 'Skills',
  'resume.about': 'About me',
  'resume.json': 'JSON',
  'resume.experience': 'Experience',
  'resume.updated': 'Updated',
  'resume.updatedLong': 'Resume updated',
  'resume.education': 'Education',
  'resume.api': 'Resume as API',
  'resume.answer': 'Response',
};

export const dictionaries: Readonly<Record<Lang, Dictionary>> = { ru, en };

export const LANG_STORAGE_KEY = 'lang';

function isLang(value: unknown): value is Lang {
  return value === 'ru' || value === 'en';
}

/** Язык из сохранённого выбора, иначе по языку браузера: русский для ru-*, иначе английский. */
export function detectLang(
  stored: string | null,
  browserLanguages: readonly string[] | undefined,
): Lang {
  if (isLang(stored)) return stored;
  const first = browserLanguages?.[0]?.toLowerCase();
  if (!first) return 'ru';
  return first === 'ru' || first.startsWith('ru-') ? 'ru' : 'en';
}

export interface I18nValue {
  readonly lang: Lang;
  readonly setLang: (lang: Lang) => void;
  readonly t: (key: MessageKey) => string;
}

export const I18nContext = createContext<I18nValue | null>(null);

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n вне LangProvider');
  return value;
}
