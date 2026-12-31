import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useDbVersion } from '../../lib/db.js';
import { ORDER_STEPS, STATUS_LABELS, getOrderStatus, itemCount, stepTime } from '../../lib/orders.js';
import { useToast } from '../../context/ToastContext.jsx';
import ItemThumb from '../../components/ItemThumb.jsx';
import LineDetails from '../../components/LineDetails.jsx';
import { getAllOrders, setOrderStatus } from '../data.js';
import { Empty, PageHead } from '../ui.jsx';
import { dateTime, money } from '../format.js';
import { countryOf } from '../../lib/delivery.js';

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'active', label: 'In progress', test: (k) => k !== 'delivered' && k !== 'cancelled' },
  { id: 'delivered', label: 'Delivered', test: (k) => k === 'delivered' },
  { id: 'cancelled', label: 'Cancelled', test: (k) => k === 'cancelled' },
];
const STATUS_OPTIONS = [...ORDER_STEPS.map((s) => s.key), 'cancelled'];

function StatusSelect({ order, onChange }) {
  const current = getOrderStatus(order).key;
  return (
    <select
      className={`a-status-select is-${current}`}
      value={current}
      onChange={(e) => onChange(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      aria-label={`Status of order ${order.id}`}
    >
      {STATUS_OPTIONS.map((k) => (
        <option key={k} value={k}>
          {STATUS_LABELS[k]}
        </option>
      ))}
    </select>
  );
}

function OrderPanel({ order, onStatus, onClose }) {
  const { address } = order;
  const history = [{ key: 'placed', at: order.createdAt }, ...(order.history ?? [])];
  return (
    <aside className="a-panel" aria-label={`Order ${order.id}`}>
      <div className="a-panel__head">
        <div>
          <h2 className="a-card__title">Order #{order.id}</h2>
          <p className="a-muted a-small">{dateTime(order.createdAt)}</p>
        </div>
        <button type="button" className="a-icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="a-panel__section">
        <span className="a-field__label">Status</span>
        <StatusSelect order={order} onChange={onStatus} />
      </div>

      <div className="a-panel__section">
        <span className="a-field__label">Items</span>
        <ul className="a-items">
          {order.items.map((item, i) => (
            <li key={i}>
              <span className="a-items__thumb">
                <ItemThumb {...item} />
              </span>
              <span className="a-items__body">
                <strong>{item.name}</strong>
                <span className="a-muted a-small">
                  {item.material} · Qty {item.qty}
                </span>
                <LineDetails size={item.size} personalization={item.personalization} />
              </span>
              <span>{money(item.price * item.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="a-totals">
          <div>
            <dt>Subtotal</dt>
            <dd>{money(order.subtotal)}</dd>
          </div>
          {order.discount > 0 ? (
            <div>
              <dt>Discount ({order.coupon?.code})</dt>
              <dd>−{money(order.discount)}</dd>
            </div>
          ) : null}
          <div>
            <dt>Delivery{countryOf(address?.country) ? ` (${countryOf(address.country).name})` : ''}</dt>
            <dd>{order.delivery > 0 ? money(order.delivery) : 'Free'}</dd>
          </div>
          <div className="a-totals__total">
            <dt>Total · cash on delivery</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
      </div>

      <div className="a-panel__section">
        <span className="a-field__label">Customer</span>
        <p>
          {address?.fullName ?? order.customer.name}
          {order.guest ? <span className="a-pill a-guest-pill">Guest · no account</span> : null}
          {order.customer.email ? (
            <>
              <br />
              <a href={`mailto:${order.customer.email}`} className="a-link">
                {order.customer.email}
              </a>
            </>
          ) : null}
          {address?.phone ? (
            <>
              <br />
              <a href={`tel:${address.phone.replace(/[^\d+]/g, '')}`} className="a-link">
                {address.phone}
              </a>
            </>
          ) : null}
        </p>
        {address ? (
          <p>
            {address.street}, {address.city}
            {countryOf(address.country) ? `, ${countryOf(address.country).name}` : ''}
            {address.notes ? <span className="a-note">“{address.notes}”</span> : null}
          </p>
        ) : null}
      </div>

      <div className="a-panel__section">
        <span className="a-field__label">History</span>
        <ul className="a-history">
          {history.map((h, i) => (
            <li key={i}>
              <span>{STATUS_LABELS[h.key]}</span>
              <span className="a-muted">{dateTime(h.at)}</span>
            </li>
          ))}
        </ul>
        {getOrderStatus(order).key === 'delivered' && stepTime(order, 'delivered') ? (
          <p className="a-muted a-small">Cash collected on delivery.</p>
        ) : null}
      </div>
    </aside>
  );
}

export default function Orders() {
  useDbVersion();
  const orders = getAllOrders();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const openId = params.get('open');
  const open = orders.find((o) => o.id === openId);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const test = FILTERS.find((f) => f.id === filter).test;
    return orders.filter(
      (o) =>
        test(getOrderStatus(o).key) &&
        (!q || o.id.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q) || o.customer.email.includes(q))
    );
  }, [orders, filter, query]);

  const changeStatus = async (order, status) => {
    try {
      const emailed = await setOrderStatus(order.owner ?? order.customer.email, order.id, status);
      const note =
        emailed === 'sent'
          ? ' · customer emailed'
          : emailed === 'failed'
            ? ' · the email to the customer could not be sent'
            : emailed === 'no_email'
              ? ' · no email to notify (guest without email)'
              : '';
      showToast(`Order #${order.id}: ${STATUS_LABELS[status]}${note}`);
    } catch (err) {
      showToast(`Couldn’t change order #${order.id}: ${err.message}`);
    }
  };

  const openOrder = (id) => setParams(id ? { open: id } : {}, { replace: true });

  return (
    <>
      <PageHead title="Orders" sub={`${orders.length} ${orders.length === 1 ? 'order' : 'orders'} · all paid in cash on delivery`} />

      <div className="a-toolbar">
        <div className="a-tabs" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`a-tab ${filter === f.id ? 'is-active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="a-search">
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Order number or customer" aria-label="Search orders" />
        </label>
      </div>

      <div className={`a-split ${open ? 'has-panel' : ''}`}>
        <div className="a-card a-card--flush">
          {shown.length ? (
            <table className="a-table a-table--click">
              <thead>
                <tr>
                  <th>Order</th>
                  <th className="a-hide-sm">Customer</th>
                  <th className="a-hide-sm">Items</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((o) => (
                  <tr key={o.id} className={o.id === openId ? 'is-selected' : ''} onClick={() => openOrder(o.id)}>
                    <td>
                      <button type="button" className="a-row-link" onClick={() => openOrder(o.id)}>
                        #{o.id}
                      </button>
                      <span className="a-muted a-small a-block">{dateTime(o.createdAt)}</span>
                    </td>
                    <td className="a-hide-sm">
                      {o.customer.name}
                      {o.guest ? <span className="a-muted a-small a-block">Guest</span> : null}
                    </td>
                    <td className="a-hide-sm">{itemCount(o)}</td>
                    <td>{money(o.total)}</td>
                    <td>
                      <StatusSelect order={o} onChange={(s) => changeStatus(o, s)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>{orders.length ? 'No orders match.' : 'No orders yet. They appear here when customers check out.'}</Empty>
          )}
        </div>

        {open ? <OrderPanel order={open} onStatus={(s) => changeStatus(open, s)} onClose={() => openOrder(null)} /> : null}
      </div>
    </>
  );
}
