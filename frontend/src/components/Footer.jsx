import { Link } from 'react-router-dom';
import { CATEGORIES } from '../data/products.js';
import { SITE } from '../site.js';
import NewsletterForm from './NewsletterForm.jsx';
import Logo from './Logo.jsx';
import { useI18n } from '../i18n/index.jsx';

const YEAR = new Date().getFullYear();

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div className="footer__brand">
            <Link to="/" className="wordmark" aria-label={t('Trisori Jewelry, home')}>
              <Logo decorative />
            </Link>
            <p>{t(SITE.tagline)}</p>
            <NewsletterForm />
          </div>

          <div>
            <h3 className="footer__title">{t('Collections')}</h3>
            <ul>
              {CATEGORIES.map((c) => (
                <li key={c.id}>
                  <Link to={`/collections/${c.id}`}>{t(c.name)}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="footer__title">Trisori</h3>
            <ul>
              <li>
                <Link to="/about">{t('Our story')}</Link>
              </li>
              <li>
                <Link to="/contact">{t('Contact')}</Link>
              </li>
              <li>
                <Link to="/ring-size">{t('Ring size guide')}</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer__title">{t('Get in touch')}</h3>
            <address>
              {SITE.address.map((line) => (
                <span key={line}>{t(line)}</span>
              ))}
              <a href={`tel:${SITE.phoneLink}`}>{SITE.phone}</a>
              <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </address>
          </div>
        </div>

        <div className="footer__bottom">
          <span>
            © {YEAR} {SITE.name}. {t('All rights reserved.')}
          </span>
        </div>
      </div>
    </footer>
  );
}
