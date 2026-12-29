import { Link } from 'react-router-dom';
import RingSizeGuide from '../components/RingSizeGuide.jsx';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

export default function RingSize() {
  const { t } = useI18n();
  useTitle('Ring size guide');
  return (
    <section className="section section--page">
      <div className="container container--narrow">
        <header className="page-head">
          <h1 className="h1">{t('How to find your ring size.')}</h1>
          <p className="lead muted">{t('At home, with a string or a ring you already have. It takes two minutes.')}</p>
        </header>
        <RingSizeGuide />
        <p className="ring-guide__cta">
          <Link to="/collections/rings" className="btn btn--dark btn--tall">
            {t('See the rings')}
          </Link>
        </p>
      </div>
    </section>
  );
}
