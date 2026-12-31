import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ONLINE } from '../lib/db.js';
import { api } from '../lib/api.js';
import { ChevronLeft, MapPin, Phone, User, XCircle, FileText } from 'lucide-react';
import { ConfirmModal } from '../components/Modal.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import NotFound from './NotFound.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ORDER_STEPS, canCancel, getOrderStatus, stepTime } from '../lib/orders.js';
import { formatDateTime, formatMoney, formatPrice, formatTime } from '../lib/format.js';
import useNow from '../lib/useNow.js';
import useTitle from '../lib/useTitle.js';
import LineDetails from '../components/LineDetails.jsx';
import { useProducts } from '../lib/catalog.js';
import ItemThumb from '../components/ItemThumb.jsx';
import { useI18n } from '../i18n/index.jsx';
import { countryOf } from '../lib/delivery.js';

export default function OrderTrack() {
  const { t } = useI18n();
  const { id } = useParams();
  useTitle('Order #{id}', { id });
  const { getOrder, cancelOrder } = useStore();
  const { showToast } = useToast();
  const now = useNow(3000);
  const [confirming, setConfirming] = useState(false);
  const [params] = useSearchParams();
  const { user } = useAuth();
  const local = getOrder(id);
  const key = params.get('key') || local?.accessKey || null;
  const [remote, setRemote] = useState(null);
  const [looking, setLooking] = useState(Boolean(key && ONLINE));
  const products = useProducts();

  useEffect(() => {
    if (!key || !ONLINE) return undefined;
    let alive = true;
    api(`/orders/${encodeURIComponent(id)}?key=${encodeURIComponent(key)}`)
      .then(({ order: found }) => alive && setRemote({ ...found, accessKey: key }))
      .catch(() => {})
      .finally(() => alive && setLooking(false));
    return () => {
      alive = false;
    };
  }, [id, key]);

  const order = remote ?? local;
  if (!order) {
    if (looking) return <section className="section section--page" aria-busy="true" />;
    if (!user && !key) return <Navigate to={`/login?next=${encodeURIComponent(`/orders/${id}`)}`} replace />;
    return <NotFound />;
  }

  const status = getOrderStatus(order, now);
  const cancelled = status.key === 'cancelled';
  const delivered = status.key === 'delivered';

  return (
    <section className="section section--page">
      <div className="container">
        <nav className="breadcrumb" aria-label={t('Breadcrumb')}>
          {user ? (
            <Link to="/orders">
              <ChevronLeft size={16} /> {t('Orders')}
            </Link>
          ) : (
            <Link to="/">
              <ChevronLeft size={16} /> {t('Home')}
            </Link>
          )}
        </nav>

        <div className="track">
          <div className="track__main">
            <div className="track-hero">
              <div className="track-hero__top">
                <span className="small muted">{t('Order #{id}', { id: order.id })}</span>
                <StatusBadge status={status} />
              </div>
              <h1 className="track-hero__title" key={status.key}>
                {cancelled ? t('Order cancelled') : t(status.step.title)}
              </h1>
              <p className="muted">
                {cancelled
                  ? t('Cancelled on {date}', { date: formatDateTime(order.cancelledAt) })
                  : delivered
                    ? t('Delivered on {date}', { date: formatDateTime(stepTime(order, 'delivered') ?? order.createdAt) })
                    : t('We’ll update this page as your order moves along.')}
              </p>
              {!cancelled ? (
                <div className="progress">
                  <span
                    className={`progress__fill ${delivered ? 'is-done' : ''}`}
                    style={{ transform: `scaleX(${Math.max(0.02, status.progress)})` }}
                  />
                </div>
              ) : null}
            </div>

            {cancelled ? (
              <p className="notice notice--danger">
                <XCircle size={20} /> {t('This order was cancelled. You have not been charged.')}
              </p>
            ) : (
              <ol className="timeline">
                {ORDER_STEPS.map((step, i) => {
                  const done = i < status.index || (delivered && i === status.index);
                  const current = i === status.index && !delivered;
                  return (
                    <li
                      key={step.key}
                      className={`timeline__step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}`}
                      style={{ '--i': i }}
                    >
                      <span className="timeline__dot">
                        {done ? (
                          <svg viewBox="0 0 16 16">
                            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                          </svg>
                        ) : null}
                      </span>
                      <div className="timeline__body">
                        <div className="timeline__head">
                          <strong>{t(step.title)}</strong>
                          {(done || current) && stepTime(order, step.key) ? (
                            <span className="small muted">{formatTime(stepTime(order, step.key))}</span>
                          ) : null}
                        </div>
                        {done || current ? <p className="small muted">{t(step.subtitle)}</p> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <aside className="track__side">
            <div className="panel">
              <h2 className="panel__title">{t('Items')}</h2>
              <ul className="line-items">
                {order.items.map((item, i) => (
                  <li key={i}>
                    <Link to={`/piece/${item.productId}`}>
                      <ItemThumb {...item} />
                    </Link>
                    <span>
                      <strong>{products.find((p) => p.id === item.productId)?.name ?? item.name}</strong>
                      <span className="small muted">
                        {products.find((p) => p.id === item.productId)?.material ?? item.material} ·{' '}
                        {t('Qty {n}', { n: item.qty })}
                      </span>
                      <LineDetails size={item.size} personalization={item.personalization} />
                    </span>
                    <span>{formatPrice(item.price * item.qty)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="panel">
              <h2 className="panel__title">{t('Delivery')}</h2>
              <ul className="info-list">
                <li>
                  <User size={18} /> {order.address.fullName}
                </li>
                <li>
                  <Phone size={18} /> {order.address.phone}
                </li>
                <li>
                  <MapPin size={18} /> {order.address.street}, {order.address.city}
                  {countryOf(order.address.country) ? `, ${t(countryOf(order.address.country).name)}` : ''}
                </li>
                {order.address.notes ? (
                  <li>
                    <FileText size={18} /> {order.address.notes}
                  </li>
                ) : null}
              </ul>
            </div>

            <div className="panel">
              <h2 className="panel__title">{t('Payment')}</h2>
              <div className="summary__row">
                <span>{t('Placed')}</span>
                <span>{formatDateTime(order.createdAt)}</span>
              </div>
              <div className="summary__row">
                <span>{t('Method')}</span>
                <span>{t('Cash on delivery')}</span>
              </div>
              <div className="summary__row">
                <span>{t('Subtotal')}</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              {order.discount > 0 ? (
                <div className="summary__row">
                  <span>{t('Discount ({code})', { code: order.coupon?.code })}</span>
                  <span className="text-success">−{formatMoney(order.discount)}</span>
                </div>
              ) : null}
              <div className="summary__row">
                <span>{t('Delivery')}</span>
                {order.delivery > 0 ? (
                  <span>{formatMoney(order.delivery)}</span>
                ) : (
                  <span className="text-success">{t('Free')}</span>
                )}
              </div>
              <div className="summary__row summary__row--total">
                <span>{cancelled ? t('Total') : delivered ? t('Paid in cash') : t('Due on delivery')}</span>
                <span>{formatMoney(order.total)}</span>
              </div>
            </div>

            {canCancel(order, now) ? (
              <>
                <button type="button" className="btn btn--danger btn--block" onClick={() => setConfirming(true)}>
                  {t('Cancel Order')}
                </button>
                <p className="small muted center">{t('Orders can be cancelled until they are being prepared.')}</p>
              </>
            ) : null}
          </aside>
        </div>
      </div>

      <ConfirmModal
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={async () => {
          try {
            const cancelled = await cancelOrder(order.id, key ?? undefined);
            if (cancelled && remote) setRemote(cancelled);
            showToast(t('Your order has been cancelled'));
          } catch (err) {
            showToast(t(err.status ? err.message : 'We couldn’t reach our server. Please check your connection and try again.'));
          }
        }}
        title={t('Cancel this order?')}
        message={t('Your pieces will be returned to our collection. This can’t be undone.')}
        confirmText={t('Cancel Order')}
        danger
      />
    </section>
  );
}
