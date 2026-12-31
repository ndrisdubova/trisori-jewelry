import { Link, useParams } from 'react-router-dom';
import { Banknote, Navigation, Sparkles } from 'lucide-react';
import NotFound from './NotFound.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { itemCount } from '../lib/orders.js';
import { firstName, formatMoney } from '../lib/format.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

const COLORS = ['#b08d57', '#d9bd8c', '#c0c0c6', '#e8e8ed', '#8c6d3f', '#1d1d1f'];

const PARTICLES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.13;
  const distance = 110 + ((i * 37) % 70);
  return {
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance),
    size: 6 + ((i * 7) % 7),
    color: COLORS[i % COLORS.length],
    round: i % 2 === 1,
    delay: (i % 4) * 25,
  };
});

const SPARKLES = [
  { x: -96, y: -72, size: 22, delay: 900 },
  { x: 102, y: -48, size: 16, delay: 1300 },
  { x: 84, y: 86, size: 20, delay: 1700 },
  { x: -88, y: 78, size: 14, delay: 2100 },
];

export default function OrderComplete() {
  const { t } = useI18n();
  useTitle('Thank you');
  const { id } = useParams();
  const { user } = useAuth();
  const { getOrder } = useStore();
  const order = getOrder(id);
  if (!order) return <NotFound />;

  const count = itemCount(order);

  return (
    <section className="complete">
      <div className="complete__stage" aria-hidden="true">
        <span className="complete__ripple" />
        <span className="complete__ripple complete__ripple--late" />
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className={`complete__particle ${p.round ? 'is-round' : ''}`}
            style={{
              '--x': `${p.x}px`,
              '--y': `${p.y}px`,
              '--s': `${p.size}px`,
              '--c': p.color,
              '--d': `${p.delay}ms`,
            }}
          />
        ))}
        {SPARKLES.map((s, i) => (
          <Sparkles
            key={i}
            className="complete__sparkle"
            size={s.size}
            style={{ '--x': `${s.x}px`, '--y': `${s.y}px`, '--d': `${s.delay}ms` }}
          />
        ))}
        <span className="complete__badge">
          <svg viewBox="0 0 52 52" className="complete__check">
            <path d="M14 27.5 22.5 36 39 17" />
          </svg>
        </span>
      </div>

      <div className="complete__text">
        <h1 className="h1">
          {user?.name
            ? t('Thank you, {name}.', { name: firstName(user.name) })
            : order.address?.fullName
              ? t('Thank you, {name}.', { name: firstName(order.address.fullName) })
              : t('Thank you.')}
        </h1>
        <p className="lead muted">{t('Your order has been placed.')}</p>
      </div>

      <div className="complete__card">
        <div className="summary__row">
          <span>{t('Order number')}</span>
          <strong>#{order.id}</strong>
        </div>
        <div className="summary__row">
          <span>{t('Items')}</span>
          <span>
            {count === 1 ? t('1 piece') : t('{n} pieces', { n: count })}
          </span>
        </div>
        {order.discount > 0 ? (
          <div className="summary__row">
            <span>{t('Discount ({code})', { code: order.coupon?.code })}</span>
            <span className="text-success">−{formatMoney(order.discount)}</span>
          </div>
        ) : null}
        <div className="summary__row">
          <span>{t('Delivery')}</span>
          {order.delivery > 0 ? <span>{formatMoney(order.delivery)}</span> : <span className="text-success">{t('Free')}</span>}
        </div>
        <p className="complete__cash">
          <Banknote size={20} />
          <span>
            {(() => {
              const [before, after] = t('Pay {amount} in cash on delivery.').split('{amount}');
              return (
                <>
                  {before}
                  <strong>{formatMoney(order.total)}</strong>
                  {after}
                </>
              );
            })()}
          </span>
        </p>
      </div>

      {order.guest ? (
        <p className="complete__guest small muted">
          {order.accessKey
            ? t('You can follow your order on this device with “Track Order”. We’ll call you on {phone} before delivery.', {
                phone: order.address.phone,
              })
            : t('We’ll call you on {phone} before delivery.', { phone: order.address.phone })}
        </p>
      ) : null}

      <div className="complete__actions">
        <Link to={`/orders/${order.id}${order.accessKey ? `?key=${order.accessKey}` : ''}`} className="btn btn--dark btn--tall">
          <Navigation size={17} /> {t('Track Order')}
        </Link>
        <Link to="/collections" className="btn btn--outline btn--tall">
          {t('Continue Shopping')}
        </Link>
      </div>
    </section>
  );
}
