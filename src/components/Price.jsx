import { formatMoney } from '../lib/format.js';
import { isOnSale, percentOff } from '../lib/catalog.js';
import { useI18n } from '../i18n/index.jsx';

// A piece's price. When discounted: the new price, the usual price crossed out, and "−15%".
// `qty` multiplies both (bag and checkout lines).
export default function Price({ product, qty = 1, className = '', badge = true }) {
  const { t } = useI18n();
  if (!isOnSale(product)) return <span className={`price ${className}`}>{formatMoney(product.price * qty)}</span>;
  return (
    <span className={`price price--sale ${className}`}>
      <span className="price__now">
        <span className="visually-hidden">{t('Now')} </span>
        {formatMoney(product.price * qty)}
      </span>{' '}
      <s className="price__was">
        <span className="visually-hidden">{t('Was')} </span>
        {formatMoney(product.regularPrice * qty)}
      </s>
      {badge ? <span className="price__off">−{percentOff(product)}%</span> : null}
    </span>
  );
}
