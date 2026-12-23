import type { Contact, Content } from '../../api/types';

export function telegramOf(content: Content): Contact | undefined {
  return content.contacts.find((contact) => contact.kind === 'telegram');
}

export function emailOf(content: Content): Contact | undefined {
  return content.contacts.find((contact) => contact.kind === 'email');
}

/** Адрес контакта для ссылки: из API, а без него — по виду контакта. */
export function contactHref(contact: Contact): string {
  if (contact.url) return contact.url;
  return contact.kind === 'email'
    ? `mailto:${contact.value}`
    : `https://t.me/${contact.value.replace(/^@/, '')}`;
}
