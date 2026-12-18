import { Link } from 'react-router-dom';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

export default function NotFound() {
  const { t } = useI18n();
  useTitle('Page not found');
  return (
    <section className="section section--page">
      <div className="container empty">
        <p className="eyebrow">404</p>
        <h1 className="h1">{t('This page has slipped away.')}</h1>
        <p className="lead muted">{t('The page you’re looking for doesn’t exist or has moved.')}</p>
        <div className="empty__actions">
          <Link to="/" className="btn btn--dark">
            {t('Back to home')}
          </Link>
          <Link to="/collections" className="btn btn--outline">
            {t('View collections')}
          </Link>
        </div>
      </div>
    </section>
  );
}
