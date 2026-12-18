import { useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Banknote, Check, ChevronLeft, Gift, Mail, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import QuantityStepper from '../components/QuantityStepper.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { flyToBag } from '../lib/flyToBag.js';
import ProductCard from '../components/ProductCard.jsx';
import ProductGallery from '../components/ProductGallery.jsx';
import Reveal from '../components/Reveal.jsx';
import NotFound from './NotFound.jsx';
import { formatPrice, getCategory } from '../data/products.js';
import { useProducts } from '../lib/catalog.js';
import useTitle from '../lib/useTitle.js';
import {
  ALLOWED_HINT,
  DEFAULT_FONT,
  FONTS,
  cleanInput,
  fontStyle,
  validPersonalization,
} from '../lib/personalize.js';
import { useI18n } from '../i18n/index.jsx';

const DETAILS = [
  { icon: Award, text: 'Made in gold or sterling silver' },
  { icon: Truck, text: 'Free, insured delivery' },
  { icon: Banknote, text: 'Pay in cash on delivery' },
  { icon: Gift, text: 'Presented in the Trisori signature box' },
  { icon: Sparkles, text: 'Complimentary cleaning and polishing, for life' },
];

// The text box and font choice for a personalized piece.
function Personalizer({ product, text, setText, fontId, setFontId, error, inputRef }) {
  const { t } = useI18n();
  const { style, maxLength, sample } = product.personalize;
  const uid = useId();
  const shown = text.trim() || sample;
  const label = style === 'bar' ? t('Your engraving') : t('Your name or number');
  // Long text gets a smaller sample (wrapping onto two lines) so it still fits its button.
  const sampleSize = shown.length > 10 ? Math.max(14, Math.round((22 * 10) / shown.length)) : 22;
  return (
    <div className="personalize">
      <label className={`field ${error ? 'has-error' : ''}`}>
        <span className="field__label personalize__label">
          {label}
          <span className="muted small" aria-live="polite">
            {text.length}/{maxLength}
          </span>
        </span>
        <input
          ref={inputRef}
          className="personalize__input"
          style={fontStyle(fontId)}
          value={text}
          onChange={(e) => setText(cleanInput(product, e.target.value))}
          placeholder={sample}
          autoComplete="off"
          spellCheck="false"
          maxLength={maxLength}
          aria-describedby={`${uid}-hint`}
          aria-invalid={error ? true : undefined}
        />
        {error ? (
          <span className="field__error">{error}</span>
        ) : (
          <span id={`${uid}-hint`} className="personalize__hint">
            {t(ALLOWED_HINT[style])}
          </span>
        )}
      </label>

      <fieldset className="font-picker">
        <legend className="field__label">{t('Font')}</legend>
        <div className="font-picker__grid">
          {FONTS.map((f) => (
            <label key={f.id} className={`font-option ${fontId === f.id ? 'is-selected' : ''}`}>
              <input
                type="radio"
                name={`${uid}-font`}
                value={f.id}
                checked={fontId === f.id}
                onChange={() => setFontId(f.id)}
                className="visually-hidden"
              />
              <span className="font-option__sample" style={{ ...fontStyle(f.id), fontSize: sampleSize }}>
                {shown}
              </span>
              <span className="font-option__name">{t(f.label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export default function Product() {
  const { t } = useI18n();
  const { id } = useParams();
  const products = useProducts();
  const product = products.find((p) => p.id === id);
  useTitle(product?.name);
  const { user } = useAuth();
  const { addToCart } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const imageRef = useRef(null);
  const addedTimer = useRef(null);
  const [text, setText] = useState('');
  const [view, setView] = useState(0); // which photo or video is shown
  const [fontId, setFontId] = useState(DEFAULT_FONT);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  if (!product) return <NotFound />;

  // For a personalized piece: the words and font, or null (with a message) if nothing is typed yet.
  const personalize = () => {
    if (!product.personalize) return null;
    const value = validPersonalization(product, text, fontId);
    if (!value) {
      setError(
        product.personalize.style === 'bar'
          ? t('Type what you would like engraved.')
          : t('Type the name or number you would like on your piece.')
      );
      inputRef.current?.focus();
    }
    return value;
  };

  const category = getCategory(product.category);
  const related = products.filter((p) => p.category === product.category && p.id !== product.id);

  const handleAdd = () => {
    const personalization = personalize();
    if (product.personalize && !personalization) return;
    addToCart(product.id, qty, personalization);
    flyToBag(imageRef.current);
    showToast(
      personalization
        ? t('{piece}, “{text}”, added to your bag', { piece: product.name, text: personalization.text })
        : t('{piece} added to your bag', { piece: product.name })
    );
    setAdded(true);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = () => {
    const personalization = personalize();
    if (product.personalize && !personalization) return;
    const words = personalization
      ? `&text=${encodeURIComponent(personalization.text)}&font=${personalization.font}`
      : '';
    const checkout = `/checkout?buy=${product.id}&qty=${qty}${words}`;
    navigate(user ? checkout : `/login?next=${encodeURIComponent(checkout)}`);
  };

  return (
    <>
      <section className="section section--page">
        <div className="container">
          <nav className="breadcrumb" aria-label={t('Breadcrumb')}>
            <Link to="/collections">
              <ChevronLeft size={16} /> {t('Collections')}
            </Link>
            <span aria-hidden="true">/</span>
            <Link to={`/collections/${category.id}`}>{t(category.name)}</Link>
          </nav>

          <div className="product">
            <ProductGallery
              product={product}
              selected={view}
              onSelect={setView}
              mainRef={imageRef}
            />

            <div className="product__info stagger">
              {product.tag ? <p className="eyebrow">{t(product.tag)}</p> : null}
              <h1 className="product__name">{product.name}</h1>
              <p className="product__material">{product.material}</p>
              <p className="product__price">{formatPrice(product.price)}</p>
              <p className="product__description">{product.description}</p>

              {product.personalize ? (
                <Personalizer
                  product={product}
                  text={text}
                  setText={(v) => {
                    setText(v);
                    if (v.trim()) setError('');
                  }}
                  fontId={fontId}
                  setFontId={setFontId}
                  error={error}
                  inputRef={inputRef}
                />
              ) : null}

              <div className="product__qty">
                <span>{t('Quantity')}</span>
                <QuantityStepper value={qty} onChange={setQty} />
              </div>

              <div className="product__actions product__actions--buy">
                <button
                  type="button"
                  className={`btn btn--outline btn--block btn--tall ${added ? 'is-added' : ''}`}
                  onClick={handleAdd}
                >
                  {added ? <Check size={18} /> : <ShoppingBag size={18} />}
                  {added ? t('Added to bag') : t('Add to Bag')}
                </button>
                <button type="button" className="btn btn--dark btn--block btn--tall" onClick={handleBuyNow}>
                  {t('Buy Now')}
                </button>
              </div>
              <Link to={`/contact?piece=${encodeURIComponent(product.name)}`} className="link product__ask">
                <Mail size={16} /> {t('Ask a question about this piece')}
              </Link>

              <ul className="product__details">
                {DETAILS.map(({ icon: Icon, text }) => (
                  <li key={text}>
                    <Icon size={20} strokeWidth={1.6} />
                    <span>{t(text)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {related.length ? (
        <section className="section section--tight">
          <div className="container">
            <Reveal className="section-head">
              <h2 className="h2">
                {t('You may also like.')} <span className="muted">{t('More {category}.', { category: t(category.name).toLowerCase() })}</span>
              </h2>
            </Reveal>
            <div className="product-grid product-grid--three">
              {related.map((p, i) => (
                <Reveal key={p.id} delay={i * 60}>
                  <ProductCard product={p} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
