import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banknote, Check, ShoppingBag, Tag, X } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import LineDetails from '../components/LineDetails.jsx';
import ItemThumb from '../components/ItemThumb.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { MAX_PER_ORDER, maxQty, useProducts } from '../lib/catalog.js';
import { computeDiscount, describeCoupon, findCoupon, forgetPromo, rememberedPromo } from '../lib/coupons.js';
import { formatMoney, formatPrice } from '../lib/format.js';
import { lineKey, validPersonalization } from '../lib/personalize.js';
import { hasSizes } from '../lib/sizes.js';
import { COUNTRIES, DEFAULT_COUNTRY, countryOf, deliveryFor } from '../lib/delivery.js';
import { EMAIL_RE } from '../lib/format.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';
import Price from '../components/Price.jsx';

function Field({ label, error, optional, wide, children }) {
  const { t } = useI18n();
  return (
    <label className={`field ${wide ? 'field--wide' : ''} ${error ? 'has-error' : ''}`}>
      <span className="field__label">
        {label} {optional ? <span className="muted">{t('(optional)')}</span> : null}
      </span>
      {children}
      {error ? <span className="field__error">{error}</span> : null}
    </label>
  );
}

export default function Checkout() {
  const { t } = useI18n();
  useTitle('Checkout');
  const [params] = useSearchParams();
  const buy = params.get('buy');
  const buyQty = Math.max(1, Math.min(MAX_PER_ORDER, parseInt(params.get('qty'), 10) || 1));
  const buyText = params.get('text');
  const buyFont = params.get('font');
  const buySize = params.get('size');
  const { user } = useAuth();
  const { cartItems, savedAddress, placeOrder, isGuest } = useStore();
  const navigate = useNavigate();
  const products = useProducts();

  const liveItems = useMemo(() => {
    if (buy) {
      const product = products.find((p) => p.id === buy);
      if (!product) return [];
      const personalization = validPersonalization(product, buyText, buyFont);
      if (product.personalize && !personalization) return [];
      const size = hasSizes(product) ? buySize : null;
      if (hasSizes(product) && !product.sizes.includes(size)) return [];
      const qty = Math.min(buyQty, maxQty(product));
      if (qty <= 0) return [];
      return [{ key: lineKey(product.id, personalization, size), product, qty, personalization, size }];
    }
    return cartItems;
  }, [buy, buyQty, buyText, buyFont, buySize, cartItems, products]);
  const [frozenItems, setFrozenItems] = useState(null);
  const items = frozenItems ?? liveItems;

  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const [coupon, setCoupon] = useState(null);
  const [promo, setPromo] = useState('');
  const [promoError, setPromoError] = useState('');
  const [applying, setApplying] = useState(false);
  const discount = computeDiscount(coupon, subtotal);

  const [form, setForm] = useState({
    fullName: savedAddress?.fullName ?? user?.name ?? '',
    phone: savedAddress?.phone ?? '',
    street: savedAddress?.street ?? '',
    city: savedAddress?.city ?? '',
    country: countryOf(savedAddress?.country) ? savedAddress.country : DEFAULT_COUNTRY,
    notes: '',
    email: '',
  });
  const delivery = deliveryFor(form.country);
  const total = subtotal - discount + delivery;
  const [errors, setErrors] = useState({});
  const [placing, setPlacing] = useState(false);
  const [stockError, setStockError] = useState('');

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const applyPromo = async (code = promo) => {
    if (applying || !code.trim()) return;
    setApplying(true);
    setPromoError('');
    try {
      setCoupon(await findCoupon(code, subtotal));
      setPromo('');
    } catch (err) {
      setPromo(code);
      setPromoError(t(err.message, err.vars));
    } finally {
      setApplying(false);
    }
  };

  const triedRemembered = useRef(false);
  useEffect(() => {
    const code = rememberedPromo();
    if (triedRemembered.current || !code || items.length === 0) return;
    triedRemembered.current = true;
    applyPromo(code);
  });

  const removeCoupon = () => {
    setCoupon(null);
    forgetPromo();
  };
  const couponText = coupon ? describeCoupon(coupon) : null;

  const submit = async (e) => {
    e.preventDefault();
    if (placing) return;
    const er = {};
    if (!form.fullName.trim()) er.fullName = t('Please enter the recipient’s name.');
    if (form.phone.replace(/\D/g, '').length < 7) er.phone = t('Please enter a valid phone number.');
    if (!form.street.trim()) er.street = t('Please enter a street address.');
    if (!form.city.trim()) er.city = t('Please enter a city.');
    if (isGuest && form.email.trim() && !EMAIL_RE.test(form.email.trim())) er.email = t('Please enter a valid email address.');
    setErrors(er);
    if (Object.keys(er).length) {
      document.querySelector(`[name="${Object.keys(er)[0]}"]`)?.focus();
      return;
    }
    setPlacing(true);
    if (coupon) {
      try {
        await findCoupon(coupon.code, subtotal);
      } catch (err) {
        setCoupon(null);
        setPromoError(`${coupon.code}: ${t(err.message, err.vars)} ${t('Your total has been updated.')}`);
        setPlacing(false);
        return;
      }
    }
    setFrozenItems(items);
    setStockError('');
    await new Promise((r) => setTimeout(r, 800));
    let order;
    try {
      order = await placeOrder({
        items: items.map((i) => ({
          productId: i.product.id,
          qty: i.qty,
          personalization: i.personalization ?? null,
          size: i.size ?? null,
        })),
        address: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          street: form.street.trim(),
          city: form.city.trim(),
          country: form.country,
          notes: form.notes.trim(),
        },
        coupon,
        fromCart: !buy,
        guestEmail: isGuest ? form.email.trim().toLowerCase() : '',
      });
    } catch (err) {
      setFrozenItems(null);
      setPlacing(false);
      if (err.couponProblem) {
        const why = err.couponProblem;
        setCoupon(null);
        forgetPromo();
        setPromoError(
          `${coupon.code}: ${t(why.reason === 'used' ? 'You’ve already used this code.' : why.reason === 'expired' ? 'This promo code has expired.' : 'This promo code isn’t valid.')} ${t('Your total has been updated.')}`
        );
        return;
      }
      if (!err.short) {
        setStockError(t(err.message));
        return;
      }
      setStockError(
        err.short
          .map(({ id, stock }) => {
            const name = items.find((i) => i.product.id === id)?.product.name ?? id;
            return stock > 0
              ? t('Only {n} of {piece} left.', { n: stock, piece: name })
              : t('{piece} has just sold out.', { piece: name });
          })
          .join(' ') + ` ${t('We’ve updated your order. Please check it and place it again.')}`
      );
      return;
    }
    if (coupon) forgetPromo();
    navigate(`/order-complete/${order.id}`, { replace: true });
  };

  if (items.length === 0) {
    return (
      <section className="section section--page">
        <div className="container">
          <EmptyState
            icon={ShoppingBag}
            title={t('Nothing to check out.')}
            message={t('Add a piece to your bag first.')}
            actionTo="/collections"
            actionLabel={t('Explore collections')}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="section section--page">
      <div className="container">
        <header className="page-head">
          <h1 className="h1">{t('Checkout.')}</h1>
          <p className="lead muted">
            {t('Delivery: {kosovo} in Kosovo, {albania} in Albania. Pay in cash when your order arrives.', {
              kosovo: formatMoney(deliveryFor('XK')),
              albania: formatMoney(deliveryFor('AL')),
            })}
          </p>
          {isGuest ? (
            <p className="checkout__guest">
              {t('No account needed.')}{' '}
              <Link to={`/login?next=${encodeURIComponent(`/checkout${window.location.search}`)}`} className="link-inline">
                {t('Have an account? Sign in')}
              </Link>
            </p>
          ) : null}
        </header>

        <form className="checkout" onSubmit={submit} noValidate>
          <div className="checkout__main">
            <section className="checkout__section">
              <h2 className="h3">{t('Where should we deliver?')}</h2>
              <div className="form">
                <Field label={t('Full name')} error={errors.fullName}>
                  <input name="fullName" autoComplete="name" value={form.fullName} onChange={set('fullName')} />
                </Field>
                <Field label={t('Phone number')} error={errors.phone}>
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={set('phone')}
                    placeholder={t('So the courier can reach you')}
                  />
                </Field>
                <Field label={t('Street address')} error={errors.street} wide>
                  <input
                    name="street"
                    autoComplete="street-address"
                    value={form.street}
                    onChange={set('street')}
                    placeholder={t('Street, building, apartment')}
                  />
                </Field>
                <Field label={t('City')} error={errors.city}>
                  <input name="city" autoComplete="address-level2" value={form.city} onChange={set('city')} />
                </Field>
                <Field label={t('Country')}>
                  <select name="country" autoComplete="country" value={form.country} onChange={set('country')}>
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {t(c.name)} · {t('delivery {amount}', { amount: formatMoney(c.price) })}
                      </option>
                    ))}
                  </select>
                </Field>
                {isGuest ? (
                  <Field label={t('Email')} error={errors.email} optional wide>
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={set('email')}
                      placeholder={t('We’ll email you when your order is on its way')}
                    />
                  </Field>
                ) : null}
                <Field label={t('Delivery notes')} optional>
                  <input
                    name="notes"
                    value={form.notes}
                    onChange={set('notes')}
                    placeholder={t('Gate code, landmark…')}
                  />
                </Field>
              </div>
            </section>

            <section className="checkout__section">
              <h2 className="h3">{t('How would you like to pay?')}</h2>
              <div className="pay-option" role="radio" aria-checked="true">
                <span className="pay-option__icon">
                  <Banknote size={22} />
                </span>
                <span className="pay-option__text">
                  <strong>{t('Cash on Delivery')}</strong>
                  <span className="muted">{t('Pay in cash when your order arrives.')}</span>
                </span>
                <span className="pay-option__check">
                  <Check size={16} strokeWidth={3} />
                </span>
              </div>
              <p className="small muted checkout__hint">
                {t('Cash is currently the only payment method. Please have {amount} ready for the courier.', {
                  amount: formatMoney(total),
                })}
              </p>
            </section>

            <section className="checkout__section">
              <h2 className="h3">{t('Promo code')}</h2>
              {coupon ? (
                <div className="coupon">
                  <span className="coupon__icon">
                    <Tag size={18} />
                  </span>
                  <span className="coupon__text">
                    <strong>{coupon.code}</strong>
                    <span>
                      {t(couponText.text, couponText.vars)} · {t('You save {amount}', { amount: formatMoney(discount) })}
                    </span>
                  </span>
                  <button type="button" className="text-btn" onClick={removeCoupon}>
                    <X size={15} /> {t('Remove')}
                  </button>
                </div>
              ) : (
                <>
                  <div className={`promo ${promoError ? 'has-error' : ''}`}>
                    <Tag size={18} className="promo__icon" />
                    <input
                      name="promo"
                      value={promo}
                      onChange={(e) => {
                        setPromo(e.target.value);
                        if (promoError) setPromoError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applyPromo();
                        }
                      }}
                      placeholder={t('Enter a promo code')}
                      autoCapitalize="characters"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className={`btn btn--small ${promo.trim() ? 'btn--dark' : 'btn--muted'}`}
                      onClick={() => applyPromo()}
                      disabled={!promo.trim() || applying}
                    >
                      {applying ? <span className="spinner" aria-hidden="true" /> : t('Apply')}
                    </button>
                  </div>
                  {promoError ? <p className="field__error">{promoError}</p> : null}
                </>
              )}
            </section>
          </div>

          <aside className="summary checkout__summary">
            <h2 className="summary__title">{t('Order summary')}</h2>
            <ul className="summary__items">
              {items.map(({ key, product, qty, personalization, size }) => (
                <li key={key}>
                  <ItemThumb productId={product.id} personalization={personalization} />
                  <span>
                    <strong>{product.name}</strong>
                    <span className="muted small">{t('Qty {n}', { n: qty })}</span>
                    <LineDetails size={size} personalization={personalization} />
                  </span>
                  <Price product={product} qty={qty} badge={false} className="price--stack" />
                </li>
              ))}
            </ul>
            <div className="summary__row">
              <span>{t('Subtotal')}</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            {coupon ? (
              <div className="summary__row">
                <span>{t('Discount ({code})', { code: coupon.code })}</span>
                <span className="text-success">−{formatMoney(discount)}</span>
              </div>
            ) : null}
            <div className="summary__row">
              <span>{t('Delivery ({country})', { country: t(countryOf(form.country).name) })}</span>
              <span>{formatMoney(delivery)}</span>
            </div>
            <div className="summary__row">
              <span>{t('Payment')}</span>
              <span>{t('Cash on delivery')}</span>
            </div>
            <div className="summary__row summary__row--total">
              <span>{t('Total')}</span>
              <span>{formatMoney(total)}</span>
            </div>
            {stockError ? (
              <p className="form-error checkout__stock-error" role="alert">
                {stockError}
              </p>
            ) : null}
            <button type="submit" className="btn btn--dark btn--block btn--tall" disabled={placing}>
              {placing ? <span className="spinner" aria-hidden="true" /> : null}
              {placing ? t('Placing your order…') : t('Place Order · {amount}', { amount: formatMoney(total) })}
            </button>
            <Link to={buy ? `/piece/${buy}` : '/bag'} className="summary__back">
              {buy ? t('Back to the piece') : t('Back to bag')}
            </Link>
          </aside>
        </form>
      </div>
    </section>
  );
}
