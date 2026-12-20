import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, PenLine, ShoppingBag } from 'lucide-react';
import MediaImg from './MediaImg.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { flyToBag } from '../lib/flyToBag.js';
import { LOW_STOCK, isSoldOut, isTracked, maxQty } from '../lib/catalog.js';
import Price from './Price.jsx';

// A piece in a grid: photo, name and price, with Add to Bag and Buy Now right on the card.
// Personalized pieces need words and a font first, so their button opens the piece.
export default function ProductCard({ product }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { addToCart, roomFor } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const mediaRef = useRef(null);
  const [added, setAdded] = useState(false);
  const timer = useRef(null);
  const href = `/piece/${product.id}`;
  const soldOut = isSoldOut(product);
  const lowStock = isTracked(product) && !soldOut && product.stock <= LOW_STOCK;

  const add = () => {
    if (roomFor(product) <= 0) {
      showToast(t('Your bag already has all {n} you can order.', { n: maxQty(product) }));
      return;
    }
    addToCart(product.id, 1);
    flyToBag(mediaRef.current?.querySelector('img'));
    showToast(t('{piece} added to your bag', { piece: product.name }));
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  };

  const buy = () => {
    const checkout = `/checkout?buy=${product.id}&qty=1`;
    navigate(user ? checkout : `/login?next=${encodeURIComponent(checkout)}`);
  };

  return (
    <article className="card">
      <Link to={href} className="card__link">
        <div className="card__media" ref={mediaRef}>
          <MediaImg src={product.image} alt={product.name} loading="lazy" />
        </div>
        <div className="card__body">
          {soldOut ? (
            <span className="card__tag card__tag--out">{t('Sold out')}</span>
          ) : lowStock ? (
            <span className="card__tag card__tag--low">
              {product.stock === 1 ? t('Only 1 left') : t('Only {n} left', { n: product.stock })}
            </span>
          ) : product.tag ? (
            <span className="card__tag">{t(product.tag)}</span>
          ) : null}
          <h3 className="card__name">{product.name}</h3>
          <p className="card__material">{product.material}</p>
          <p className="card__price">
            <Price product={product} />
          </p>
        </div>
      </Link>

      <div className="card__actions">
        {soldOut ? (
          <button type="button" className="card__btn card__btn--wide card__btn--soldout" disabled>
            {t('Sold out')}
          </button>
        ) : product.personalize ? (
          <Link to={href} className="card__btn card__btn--dark card__btn--wide">
            <PenLine size={16} /> {t('Personalize')}
          </Link>
        ) : (
          <>
            <button
              type="button"
              className={`card__btn card__btn--outline ${added ? 'is-added' : ''}`}
              onClick={add}
              aria-label={t('Add {piece} to your bag', { piece: product.name })}
            >
              {added ? <Check size={16} /> : <ShoppingBag size={16} />}
              <span className="card__btn-label">{added ? t('Added') : t('Add to Bag')}</span>
            </button>
            <button type="button" className="card__btn card__btn--dark" onClick={buy}>
              {t('Buy Now')}
            </button>
          </>
        )}
      </div>
    </article>
  );
}
