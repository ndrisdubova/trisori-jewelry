import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Pencil, PenLine, Search, Trash2 } from 'lucide-react';
import { useDbVersion } from '../../lib/db.js';
import { getSubscribers, subscribersCsv, unsubscribe } from '../../lib/newsletter.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Dialog, Empty, PageHead } from '../ui.jsx';
import { date, dateTime } from '../format.js';
import { apiAvailable } from '../server.js';
import { deleteNewsletter, failedDeliveries, resumeNewsletter, stopNewsletter, useNewsletterEmails } from '../newsletterEmails.js';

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
        {apiAvailable ? (
          <Link to="/admin/newsletter/write" className="a-btn a-btn--primary">
            <PenLine size={16} /> Write an email
          </Link>
        ) : null}
      </PageHead>

      {apiAvailable ? <SentEmails /> : null}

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
            await unsubscribe(removing.email);
            showToast('Subscriber removed');
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const audienceLabel = (e) =>
  ({
    subscribers: 'To subscribers',
    customers: 'To customers',
    everyone: 'To subscribers and customers',
    chosen: `To ${plural(e.emails.length, 'chosen person', 'chosen people')}`,
  })[e.audience] ?? 'To subscribers';

function StatusPill({ email }) {
  if (email.status === 'sending') return <span className="a-pill is-on">Sending {email.sent + email.failed + email.skipped} / {email.total}</span>;
  if (email.status === 'stopped') return <span className="a-pill is-warn">Stopped</span>;
  if (email.status === 'draft') return <span className="a-pill">Draft</span>;
  return <span className="a-pill">Sent</span>;
}

function SentEmails() {
  const { emails, loading, error, connected, replace, reload } = useNewsletterEmails();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [openFailed, setOpenFailed] = useState(null);
  const [removing, setRemoving] = useState(null);

  if (!connected || (loading && !emails.length)) return null;

  const act = async (fn, email, done) => {
    try {
      replace(await fn(email.id));
      showToast(done);
      reload();
    } catch (err) {
      showToast(err.message);
    }
  };

  const toggleFailed = async (email) => {
    if (openFailed?.id === email.id) return setOpenFailed(null);
    try {
      setOpenFailed({ id: email.id, list: await failedDeliveries(email.id) });
    } catch (err) {
      showToast(err.message);
    }
    return undefined;
  };

  return (
    <section className="a-card a-card--flush a-newsletter-emails">
      <h2 className="a-card__title">Emails</h2>
      {error ? <p className="a-field__error">{error}</p> : null}
      {emails.length ? (
        <table className="a-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th className="a-hide-sm">Date</th>
              <th>Status</th>
              <th className="a-hide-sm">Delivered</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {emails.map((e) => (
              <tr key={e.id}>
                <td>
                  <strong>{e.subject}</strong>
                  <span className="a-muted a-small a-block">{audienceLabel(e)}</span>
                  {e.note ? <span className="a-muted a-small a-block">{e.note}</span> : null}
                  {openFailed?.id === e.id ? (
                    <ul className="a-failed-list">
                      {openFailed.list.map((f) => (
                        <li key={f.email}>
                          {f.email} <span className="a-muted">· {f.error}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </td>
                <td className="a-hide-sm">{dateTime(e.createdAt)}</td>
                <td>
                  <StatusPill email={e} />
                </td>
                <td className="a-hide-sm">
                  {e.status === 'draft' ? <span className="a-muted">Not sent yet</span> : plural(e.sent, 'email', 'emails')}
                  {e.failed ? (
                    <button type="button" className="a-link-btn a-block" onClick={() => toggleFailed(e)}>
                      {e.failed} failed
                    </button>
                  ) : null}
                  {e.status !== 'sending' && e.pending ? <span className="a-muted a-small a-block">{e.pending} not sent yet</span> : null}
                </td>
                <td className="a-actions">
                  {e.status === 'sending' ? (
                    <button type="button" className="a-btn a-btn--small" onClick={() => act(stopNewsletter, e, 'Stopped')}>
                      Stop
                    </button>
                  ) : e.pending || e.failed ? (
                    <button type="button" className="a-btn a-btn--small" onClick={() => act(resumeNewsletter, e, 'Sending the rest')}>
                      Send the rest
                    </button>
                  ) : null}
                  {e.status === 'draft' || e.status === 'stopped' ? (
                    <Link to={`/admin/newsletter/write/${e.id}`} className="a-btn a-btn--small">
                      <Pencil size={14} /> Edit
                    </Link>
                  ) : null}
                  {e.status !== 'draft' ? (
                    <button type="button" className="a-btn a-btn--small" onClick={() => navigate('/admin/newsletter/write', { state: { from: e } })}>
                      Use again
                    </button>
                  ) : null}
                  {e.status !== 'sending' ? (
                    <button
                      type="button"
                      className="a-icon-btn a-icon-btn--danger"
                      onClick={() => setRemoving(e)}
                      aria-label={`Delete ${e.subject}`}
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty>No emails sent yet. Use “Write an email” to send one to every subscriber.</Empty>
      )}
      {removing ? (
        <Dialog
          title={removing.status === 'draft' ? 'Delete this draft?' : 'Delete this email?'}
          text={
            removing.status === 'draft'
              ? `“${removing.subject}”`
              : `“${removing.subject}” is removed from this list. Emails already sent stay in people’s inboxes.`
          }
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            await deleteNewsletter(removing.id);
            showToast('Deleted');
            reload();
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </section>
  );
}
