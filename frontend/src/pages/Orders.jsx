import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Package, Search } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { getOrderStatus, isActive, itemCount } from '../lib/orders.js';
import { formatDate, formatMoney } from '../lib/format.js';
import useNow from '../lib/useNow.js';
import useTitle from '../lib/useTitle.js';
import ItemThumb from '../components/ItemThumb.jsx';
import { useI18n } from '../i18n/index.jsx';

function OrderCard({ order, now, index }) {
  const { t } = useI18n();
  const status = getOrderStatus(order, now);
  const count = itemCount(order);
  return (
    <Link to={`/orders/${order.id}`} className="order-card" style={{ '--i': index }}>
      <div className="order-card__top">
        <div>
          <strong>#{order.id}</strong>
          <span className="small muted">{formatDate(order.createdAt)}</span>
        </div>
        <StatusBadge status={status} />
      </div>
      <div className="order-card__bottom">
        <div className="order-card__thumbs">
          {order.items.slice(0, 3).map((item, i) => (
            <ItemThumb key={i} {...item} width={160} />
          ))}
          {order.items.length > 3 ? <span>+{order.items.length - 3}</span> : null}
        </div>
        <div className="order-card__total">
          <strong>{formatMoney(order.total)}</strong>
          <span className="small muted">
            {count === 1 ? t('1 piece') : t('{n} pieces', { n: count })} · {t('Cash')}
          </span>
        </div>
        <ChevronRight size={18} className="order-card__chevron" />
      </div>
    </Link>
  );
}

export default function Orders() {
  const { t } = useI18n();
  useTitle('Orders');
  const { orders, getOrder } = useStore();
  const navigate = useNavigate();
  const now = useNow(5000);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  const active = orders.filter((o) => isActive(o, now));
  const past = orders.filter((o) => !isActive(o, now));

  const track = (e) => {
    e.preventDefault();
    const raw = query.trim().toUpperCase().replace(/^#/, '');
    if (!raw) return;
    const id = raw.startsWith('TR') ? raw : `TR${raw}`;
    if (getOrder(id)) navigate(`/orders/${id}`);
    else setError(t('No order with that number on this account.'));
  };

  return (
    <section className="section section--page">
      <div className="container container--narrow">
        <header className="page-head">
          <h1 className="h1">{t('Orders.')}</h1>
          <p className="lead muted">{t('Track your orders and see everything you’ve bought.')}</p>
        </header>

        <form className={`search ${error ? 'has-error' : ''}`} onSubmit={track} role="search">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (error) setError('');
            }}
            placeholder={t('Track an order, e.g. TR482913')}
            aria-label={t('Order number')}
            autoCapitalize="characters"
          />
          {query ? (
            <button type="submit" className="btn btn--small btn--dark">
              {t('Track')}
            </button>
          ) : null}
        </form>
        {error ? <p className="field__error">{error}</p> : null}

        {orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title={t('No orders yet.')}
            message={t('When you place an order, you can track it and see your history here.')}
            actionTo="/collections"
            actionLabel={t('Start shopping')}
          />
        ) : (
          <>
            {active.length ? (
              <>
                <h2 className="h3 orders__heading">{t('In progress')}</h2>
                <div className="orders__list">
                  {active.map((o, i) => (
                    <OrderCard key={o.id} order={o} now={now} index={i} />
                  ))}
                </div>
              </>
            ) : null}
            {past.length ? (
              <>
                <h2 className="h3 orders__heading">{t('Order history')}</h2>
                <div className="orders__list">
                  {past.map((o, i) => (
                    <OrderCard key={o.id} order={o} now={now} index={active.length + i} />
                  ))}
                </div>
              </>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
