import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { useDbVersion } from '../../lib/db.js';
import { getSubscribers, subscribersCsv, unsubscribe } from '../../lib/newsletter.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Dialog, Empty, PageHead } from '../ui.jsx';
import { date } from '../format.js';

export default function Newsletter() {
  useDbVersion();
  const subscribers = getSubscribers();
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [removing, setRemoving] = useState(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? subscribers.filter((s) => s.email.includes(q)) : subscribers;
  }, [subscribers, query]);

  const exportCsv = () => {
    const blob = new Blob([subscribersCsv(subscribers)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trisori-newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHead title="Newsletter" sub={`${subscribers.length} ${subscribers.length === 1 ? 'subscriber' : 'subscribers'}`}>
        <button type="button" className="a-btn" onClick={exportCsv} disabled={!subscribers.length}>
          <Download size={16} /> Export CSV
        </button>
      </PageHead>

      <div className="a-toolbar">
        <label className="a-search">
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search emails" aria-label="Search subscribers" />
        </label>
      </div>

      <div className="a-card a-card--flush">
        {shown.length ? (
          <table className="a-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Subscribed</th>
                <th className="a-hide-sm">From</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.email}>
                  <td>
                    <a href={`mailto:${s.email}`} className="a-link">
                      {s.email}
                    </a>
                  </td>
                  <td>{date(s.subscribedAt)}</td>
                  <td className="a-hide-sm a-muted">{s.source === 'footer' ? 'Website footer' : s.source}</td>
                  <td className="a-actions">
                    <button type="button" className="a-icon-btn a-icon-btn--danger" onClick={() => setRemoving(s)} aria-label={`Remove ${s.email}`} title="Remove">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>{subscribers.length ? 'No emails match.' : 'No subscribers yet. Visitors sign up in the website footer.'}</Empty>
        )}
      </div>

      {removing ? (
        <Dialog
          title="Remove this subscriber?"
          text={removing.email}
          confirmLabel="Remove"
          danger
          onConfirm={async () => {
            await unsubscribe(removing.email); // an error stays in the dialog
            showToast('Subscriber removed');
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}
