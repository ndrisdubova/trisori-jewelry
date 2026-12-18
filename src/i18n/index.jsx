// Languages: English (default) and Albanian.
// Text is written in English in the code and wrapped in t('…'); `sq.js` gives the Albanian for
// each English sentence. Anything missing from sq.js simply shows in English.
// Placeholders: t('Thank you, {name}.', { name }) .
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useStored, write } from '../lib/db.js';
import { DICTS, fill, setCurrentLang, translate } from './core.js';

const KEY = 'trisori:lang';

const I18nContext = createContext({ lang: 'en', setLang: () => {}, t: (s, v) => fill(s, v) });

export function LanguageProvider({ children, forced }) {
  const stored = useStored(KEY, 'en');
  const lang = forced ?? (DICTS[stored] !== undefined ? stored : 'en');
  if (!forced) setCurrentLang(lang); // dates formatted during this render use the right language

  useEffect(() => {
    if (!forced) document.documentElement.lang = lang;
  }, [lang, forced]);

  const setLang = useCallback((l) => write(KEY, l), []);
  const t = useCallback((text, vars) => translate(lang, text, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useI18n = () => useContext(I18nContext);
