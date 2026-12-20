import { Link } from 'react-router-dom';
import { useDbVersion } from '../../lib/db.js';
import { useRawProducts } from '../../lib/catalog.js';
import { getMessages } from '../../lib/messages.js';
import { getSubscribers } from '../../lib/newsletter.js';
import { getOrderStatus, isActive, isCancelled } from '../../lib/orders.js';
import { getAllOrders, getCustomerCount } from '../data.js';
import { Empty, PageHead } from '../ui.jsx';
import { dateTime, money } from '../format.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import CopyToDatabase from '../CopyToDatabase.jsx';

export default function Dashboard() {
  useDbVersion(); // refresh when anything changes
  const products = useRawProducts();
  const orders = getAllOrders();
  const messages = getMessages();
  const subscribers = getSubscribers();

  const live = orders.filter((o) => !isCancelled(o));
  const revenue = live.reduce((sum, o) => sum + o.total, 0);
  const delivered = live.filter((o) => getOrderStatus(o).key === 'delivered');
  const active = orders.filter((o) => isActive(o));
  const unread = messages.filter((m) => !m.read);

  const stats = [
    { label: 'Revenue', value: money(revenue), note: `${money(delivered.reduce((s, o) => s + o.total, 0))} delivered`, to: '/admin/orders' },
    { label: 'Orders', value: orders.length, note: `${active.length} in progress`, to: '/admin/orders' },
    { label: 'Products', value: products.length, note: `${products.filter((p) => p.personalize).length} personalizable`, to: '/admin/products' },
    { label: 'Messages', value: messages.length, note: `${unread.length} unread`, to: '/admin/messages' },
    { label: 'Subscribers', value: subscribers.length, note: 'Newsletter', to: '/admin/newsletter' },
    { label: 'Customers', value: getCustomerCount(), note: 'Accounts', to: '/admin/orders' },
  ];

  return (
    <>
      <PageHead title="Dashboard" sub="An overview of the store." />
      <CopyToDatabase reminder />

      <div className="a-stats">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className="a-stat">
            <span className="a-stat__label">{s.label}</span>
            <span className="a-stat__value">{s.value}</span>
            <span className="a-stat__note">{s.note}</span>
          </Link>
        ))}
      </div>

      <div className="a-grid-2">
        <section className="a-card">
          <div className="a-card__head">
            <h2 className="a-card__title">Recent orders</h2>
            <Link to="/admin/orders" className="a-link">
              View all
            </Link>
          </div>
          {orders.length ? (
            <ul className="a-list">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/orders?open=${o.id}`} className="a-list__row">
                    <span>
                      <strong>#{o.id}</strong>
                      <span className="a-muted"> · {o.customer.name}</span>
                      <span className="a-list__sub">{dateTime(o.createdAt)}</span>
                    </span>
                    <span className="a-list__end">
                      <StatusBadge status={getOrderStatus(o)} />
                      <span>{money(o.total)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No orders yet.</Empty>
          )}
        </section>

        <section className="a-card">
          <div className="a-card__head">
            <h2 className="a-card__title">Latest messages</h2>
            <Link to="/admin/messages" className="a-link">
              View all
            </Link>
          </div>
          {messages.length ? (
            <ul className="a-list">
              {messages.slice(0, 6).map((m) => (
                <li key={m.id}>
                  <Link to={`/admin/messages?open=${m.id}`} className="a-list__row">
                    <span>
                      <strong className={m.read ? '' : 'a-unread'}>{m.name}</strong>
                      <span className="a-list__sub">{m.message.slice(0, 70)}{m.message.length > 70 ? '…' : ''}</span>
                    </span>
                    <span className="a-list__end a-muted">{dateTime(m.sentAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No messages yet.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
