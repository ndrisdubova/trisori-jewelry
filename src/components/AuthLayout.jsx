import Img from './Img.jsx';
import Logo from './Logo.jsx';
import { IMAGES } from '../data/products.js';
import { useI18n } from '../i18n/index.jsx';

export default function AuthLayout({ title, subtitle, children }) {
  const { t } = useI18n();
  return (
    <section className="auth">
      <div className="auth__media">
        <Img src={IMAGES.featureDark} alt="" />
        <div className="auth__media-shade" />
        <div className="auth__media-text">
          <Logo variant="full" tone="light" className="auth__logo" />
          <p>{t('Gold & silver, beautifully simple.')}</p>
        </div>
      </div>
      <div className="auth__panel">
        <div className="auth__form stagger">
          <h1 className="h1">{title}</h1>
          <p className="lead muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
