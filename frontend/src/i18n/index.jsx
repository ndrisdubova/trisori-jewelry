import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { fill, setCurrentLang, translate } from './core.js';

export const SITE_LANG = 'sq';

const I18nContext = createContext({ lang: 'en', t: (s, v) => fill(s, v) });

export function LanguageProvider({ children, forced }) {
  const lang = forced ?? SITE_LANG;
  if (!forced) setCurrentLang(lang);

  useEffect(() => {
    if (!forced) document.documentElement.lang = lang;
  }, [lang, forced]);

  const t = useCallback((text, vars) => translate(lang, text, vars), [lang]);
  const value = useMemo(() => ({ lang, t }), [lang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
