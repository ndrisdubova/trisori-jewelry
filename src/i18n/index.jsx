// The website is in Albanian. (The admin is in English: it uses <LanguageProvider forced="en">.)
// Text is written in English in the code and wrapped in t('…'); `sq.js` gives the Albanian for
// each English sentence. Anything missing from sq.js would show in English, so add it there.
// Placeholders: t('Thank you, {name}.', { name }) .
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { fill, setCurrentLang, translate } from './core.js';

export const SITE_LANG = 'sq';

const I18nContext = createContext({ lang: 'en', t: (s, v) => fill(s, v) });

export function LanguageProvider({ children, forced }) {
  const lang = forced ?? SITE_LANG;
  if (!forced) setCurrentLang(lang); // dates and prices formatted during this render use Albanian

  useEffect(() => {
    if (!forced) document.documentElement.lang = lang;
  }, [lang, forced]);

  const t = useCallback((text, vars) => translate(lang, text, vars), [lang]);
  const value = useMemo(() => ({ lang, t }), [lang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useI18n = () => useContext(I18nContext);
