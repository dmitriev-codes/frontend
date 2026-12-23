import { createContext, useContext } from 'react';
import type { MessageKey } from './i18n';

export type SectionId = 'home' | 'experience' | 'resume' | 'contact';

/**
 * Разделы этапа 4. «Заметки» и «Под капотом» появятся вместе со своими экранами
 * на следующих этапах, до этого клавиш у них нет.
 */
export const SECTIONS: readonly {
  readonly id: SectionId;
  readonly path: string;
  readonly label: MessageKey;
}[] = [
  { id: 'home', path: '/', label: 'section.home' },
  { id: 'experience', path: '/experience', label: 'section.experience' },
  { id: 'resume', path: '/resume', label: 'section.resume' },
  { id: 'contact', path: '/contact', label: 'section.contact' },
];

export type FieldColor = 'green' | 'black' | 'pink' | 'blue';

export interface KassaValue {
  /** Сколько раз оторвали чек; ключ ленты, чтобы напечатать её заново. */
  readonly tears: number;
  readonly tear: () => void;
}

export const KassaContext = createContext<KassaValue | null>(null);

export function useKassa(): KassaValue {
  const value = useContext(KassaContext);
  if (!value) throw new Error('useKassa вне Kassa');
  return value;
}
