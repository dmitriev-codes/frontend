import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lang } from '../api/types';
import { detectLang, dictionaries, I18nContext, LANG_STORAGE_KEY, type MessageKey } from './i18n';

function readStored(): string | null {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function LangProvider({ children }: { readonly children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() =>
    detectLang(readStored(), typeof navigator === 'undefined' ? undefined : navigator.languages),
  );

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // приватный режим без хранилища: выбор живёт до перезагрузки
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(() => {
    const dictionary = dictionaries[lang];
    return { lang, setLang, t: (key: MessageKey) => dictionary[key] };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
