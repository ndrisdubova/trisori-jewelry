import { SITE } from '../site.js';
import LanguageSwitch from '../components/LanguageSwitch.jsx';
import Logo from '../components/Logo.jsx';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

// Shown to visitors while maintenance mode is on (Admin → Settings).
export default function Maintenance() {
  const { t } = useI18n();
  useTitle('Back soon');
  return (
    <main className="maintenance">
      <Logo variant="full" className="maintenance__logo" />
      <h1 className="maintenance__title">{t('We’ll be back soon.')}</h1>
      <p className="maintenance__text">
        {t('We’re making a few improvements to the website. Please check back shortly.')}
      </p>
      <p className="maintenance__contact">
        {t('Need us now?')} <a href={`tel:${SITE.phone.replace(/[^\d+]/g, '')}`}>{SITE.phone}</a> ·{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
      </p>
      <LanguageSwitch className="maintenance__lang" />
    </main>
  );
}
