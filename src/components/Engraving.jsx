import { fontStyle, getFont } from '../lib/personalize.js';
import { useI18n } from '../i18n/index.jsx';

// The words on a personalized piece, shown in the font the customer chose.
export default function Engraving({ value, className = '' }) {
  const { t } = useI18n();
  if (!value) return null;
  const font = getFont(value.font);
  return (
    <span className={`engraving ${className}`}>
      <span className="engraving__text" style={fontStyle(value.font)} translate="no">
        “{value.text}”
      </span>
      {font ? <span className="engraving__font">{t('{font} font', { font: t(font.label) })}</span> : null}
    </span>
  );
}
