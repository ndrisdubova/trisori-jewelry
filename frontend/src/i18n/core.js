import SQ from './sq.js';

export const LANGUAGES = [
  { id: 'en', label: 'English', short: 'EN', locale: 'en-US' },
  { id: 'sq', label: 'Shqip', short: 'SQ', locale: 'sq-AL' },
];
export const DICTS = { en: null, sq: SQ };

let current = 'en';
export const setCurrentLang = (lang) => {
  current = lang;
};
export const currentLang = () => current;
export const currentLocale = () => LANGUAGES.find((l) => l.id === current)?.locale ?? 'en-US';

export function fill(text, vars) {
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m)) : text;
}

export function translate(lang, text, vars) {
  if (text == null) return text;
  return fill(DICTS[lang]?.[text] ?? text, vars);
}
