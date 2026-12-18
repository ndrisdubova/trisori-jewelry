import { useI18n } from '../i18n/index.jsx';
import { LANGUAGES } from '../i18n/core.js';

// EN | SQ switch. The choice is remembered on this device.
export default function LanguageSwitch({ className = '' }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label={t('Language')}>
      {LANGUAGES.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          className={`lang-switch__opt ${lang === l.id ? 'is-active' : ''}`}
          aria-pressed={lang === l.id}
          aria-label={l.label}
          title={l.label}
          onClick={() => setLang(l.id)}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
