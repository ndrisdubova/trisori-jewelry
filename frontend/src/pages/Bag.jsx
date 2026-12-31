import { Link, useNavigate } from 'react-router-dom';
import { Banknote, ShoppingBag, X } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import LineDetails from '../components/LineDetails.jsx';
import ItemThumb from '../components/ItemThumb.jsx';
import QuantityStepper from '../components/QuantityStepper.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { LOW_STOCK, isSoldOut, isTracked } from '../lib/catalog.js';
import { formatMoney, formatPrice } from '../lib/format.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';
import Price from '../components/Price.jsx';
import { LOWEST_DELIVERY, deliveryFor } from '../lib/delivery.js';

export default function Bag() {
  const { t } = useI18n();
  useTitle('Bag');
  const { cartItems, unavailableItems, cartCount, subtotal, updateQty, removeFromCart } = useStore();
  const navigate = useNavigate();

  return (
    <section className="section section--page">
      <div className="container">
        <header className="page-head">
          <h1 className="h1">{t('Your bag.')}</h1>
          {cartCount ? (
            <p className="lead muted">
              {cartCount === 1 ? t('1 piece') : t('{n} pieces', { n: cartCount })} · {t('Delivery from {amount}', { amount: formatMoney(LOWEST_DELIVERY) })} ·{' '}
              {t('Pay in cash on delivery')}
            </p>
          ) : null}
        </header>

        {cartItems.length === 0 && unavailableItems.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={t('Your bag is empty.')}
            message={t('Find something beautiful. Everything you add will appear here.')}
            actionTo="/collections"
            actionLabel={t('Explore collections')}
          />
        ) : (
          <div className="bag">
            <ul className="bag__items">
              {cartItems.map(({ key, product, qty, max, personalization, size }) => (
                <li key={key} className="bag-item">
                  <Link to={`/piece/${product.id}`} className="bag-item__media">
                    <ItemThumb productId={product.id} personalization={personalization} width={400} />
                  </Link>
                  <div className="bag-item__body">
                    <div className="bag-item__top">
                      <div>
                        <Link to={`/piece/${product.id}`} className="bag-item__name">
                          {product.name}
                        </Link>
                        <p className="bag-item__meta">{product.material}</p>
                        <LineDetails size={size} personalization={personalization} />
                        {isTracked(product) && product.stock <= LOW_STOCK ? (
                          <p className="bag-item__stock">
                            {product.stock === 1 ? t('Only 1 left') : t('Only {n} left', { n: product.stock })}
                          </p>
                        ) : null}
                      </div>
                      <p className="bag-item__price">
                        <Price product={product} qty={qty} badge={false} />
                      </p>
                    </div>
                    <div className="bag-item__bottom">
                      <QuantityStepper small value={qty} max={max} onChange={(v) => updateQty(key, v)} />
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => removeFromCart(key)}
                      >
                        <X size={15} /> {t('Remove')}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
              {unavailableItems.map(({ key, product, personalization, size }) => (
                <li key={key} className="bag-item bag-item--unavailable">
                  <Link to={`/piece/${product.id}`} className="bag-item__media">
                    <ItemThumb productId={product.id} personalization={personalization} width={400} />
                  </Link>
                  <div className="bag-item__body">
                    <div className="bag-item__top">
                      <div>
                        <Link to={`/piece/${product.id}`} className="bag-item__name">
                          {product.name}
                        </Link>
                        <p className="bag-item__meta">{product.material}</p>
                        <LineDetails size={size} personalization={personalization} />
                        <p className="bag-item__stock">
                          {isSoldOut(product) ? t('Sold out') : t('No more left: the rest are in your bag above.')}
                        </p>
                      </div>
                    </div>
                    <div className="bag-item__bottom">
                      <button type="button" className="text-btn" onClick={() => removeFromCart(key)}>
                        <X size={15} /> {t('Remove')}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <aside className="summary">
              <h2 className="summary__title">{t('Summary')}</h2>
              <div className="summary__row">
                <span>{t('Subtotal')}</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="summary__row">
                <span>{t('Delivery')}</span>
                <span className="muted">{t('Kosovo {kosovo} · Albania {albania}', {
                  kosovo: formatMoney(deliveryFor('XK')),
                  albania: formatMoney(deliveryFor('AL')),
                })}</span>
              </div>
              <div className="summary__row summary__row--total">
                <span>{t('Total before delivery')}</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <button
                type="button"
                className="btn btn--dark btn--block btn--tall"
                onClick={() => navigate('/checkout')}
                disabled={cartItems.length === 0}
              >
                {t('Check Out')}
              </button>
              <p className="summary__note">
                <Banknote size={18} />
                <span>
                  {t('Pay in cash when your order arrives. Have a promo code? Add it at checkout.')}
                </span>
              </p>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
