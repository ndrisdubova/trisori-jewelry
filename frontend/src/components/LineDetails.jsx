import Engraving from './Engraving.jsx';
import { sizeLabel } from '../lib/sizes.js';
import { useI18n } from '../i18n/index.jsx';

export default function LineDetails({ size, personalization }) {
  const { t } = useI18n();
  return (
    <>
      {size ? <span className="line-size">{t('Size {size}', { size: sizeLabel(size) })}</span> : null}
      <Engraving value={personalization} />
    </>
  );
}
