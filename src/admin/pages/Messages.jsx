import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCheck, Mail, MailOpen, Trash2, X } from 'lucide-react';
import { useDbVersion } from '../../lib/db.js';
import { deleteMessage, getMessages, markAllRead, markMessage } from '../../lib/messages.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Dialog, Empty, PageHead } from '../ui.jsx';
import { dateTime } from '../format.js';

export default function Messages() {
  useDbVersion();
  const messages = getMessages();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const [deleting, setDeleting] = useState(null);
  const [filter, setFilter] = useState('all');
  const openId = params.get('open');
  const open = messages.find((m) => m.id === openId);
  const unread = messages.filter((m) => !m.read).length;
  const shown = filter === 'unread' ? messages.filter((m) => !m.read || m.id === openId) : messages;

  // Opening a message (here or from the dashboard) marks it as read. It can be marked unread again
  // from the list or the panel, and stays unread until it is opened again.
  useEffect(() => {
    const m = openId && getMessages().find((x) => x.id === openId);
    if (m && !m.read) markMessage(openId, true).catch(() => {}); // the next refresh shows it again
  }, [openId]);

  const select = (id) => setParams(id ? { open: id } : {}, { replace: true });

  const toggleRead = (m) => {
    showToast(m.read ? 'Marked as unread' : 'Marked as read');
    markMessage(m.id, !m.read).catch((err) => showToast(`Couldn’t save: ${err.message}`));
  };

  return (
    <>
      <PageHead title="Messages" sub={`${messages.length} ${messages.length === 1 ? 'message' : 'messages'} · ${unread} unread`}>
        <button
          type="button"
          className="a-btn"
          disabled={!unread}
          onClick={() => {
            showToast('All messages marked as read');
            markAllRead().catch((err) => showToast(`Couldn’t save: ${err.message}`));
          }}
        >
          <CheckCheck size={16} /> Mark all as read
        </button>
      </PageHead>

      {messages.length ? (
        <div className="a-toolbar">
          <div className="a-tabs" role="tablist">
            {[
              { id: 'all', label: 'All' },
              { id: 'unread', label: `Unread${unread ? ` (${unread})` : ''}` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={filter === t.id}
                className={`a-tab ${filter === t.id ? 'is-active' : ''}`}
                onClick={() => setFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {messages.length ? (
        <div className={`a-split ${open ? 'has-panel' : ''}`}>
          <div className="a-card a-card--flush">
            {shown.length ? null : <p className="a-empty">No unread messages.</p>}
            <ul className="a-inbox">
              {shown.map((m) => (
                <li key={m.id} className="a-inbox__item">
                  <button
                    type="button"
                    className={`a-inbox__row ${m.read ? '' : 'is-unread'} ${m.id === openId ? 'is-selected' : ''}`}
                    onClick={() => select(m.id)}
                  >
                    <span className="a-inbox__top">
                      <strong>{m.name}</strong>
                      <span className="a-muted a-small">{dateTime(m.sentAt)}</span>
                    </span>
                    <span className="a-inbox__reason">{m.reason}{m.piece ? ` · ${m.piece}` : ''}</span>
                    <span className="a-inbox__preview">{m.message}</span>
                  </button>
                  <button
                    type="button"
                    className="a-icon-btn a-inbox__toggle"
                    onClick={() => toggleRead(m)}
                    aria-label={m.read ? `Mark message from ${m.name} as unread` : `Mark message from ${m.name} as read`}
                    title={m.read ? 'Mark as unread' : 'Mark as read'}
                  >
                    {m.read ? <Mail size={16} /> : <MailOpen size={16} />}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {open ? (
            <aside className="a-panel" aria-label={`Message from ${open.name}`}>
              <div className="a-panel__head">
                <div>
                  <h2 className="a-card__title">{open.name}</h2>
                  <p className="a-muted a-small">{dateTime(open.sentAt)}</p>
                </div>
                <button type="button" className="a-icon-btn" onClick={() => select(null)} aria-label="Close" title="Close">
                  <X size={18} />
                </button>
              </div>
              <div className="a-panel__section">
                <p>
                  <a href={`mailto:${open.email}`} className="a-link">
                    {open.email}
                  </a>
                  {open.phone ? (
                    <>
                      <br />
                      <a href={`tel:${open.phone.replace(/[^\d+]/g, '')}`} className="a-link">
                        {open.phone}
                      </a>
                    </>
                  ) : null}
                </p>
                <p className="a-muted a-small">
                  {open.reason}
                  {open.piece ? ` · ${open.piece}` : ''}
                </p>
              </div>
              <div className="a-panel__section">
                <p className="a-message">{open.message}</p>
              </div>
              <div className="a-panel__actions">
                <a
                  className="a-btn a-btn--primary"
                  href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.reason || 'Your message to Trisori'}`)}`}
                >
                  <Mail size={16} /> Reply by email
                </a>
                <button type="button" className="a-btn" onClick={() => toggleRead(open)}>
                  {open.read ? <Mail size={16} /> : <MailOpen size={16} />}
                  {open.read ? 'Mark as unread' : 'Mark as read'}
                </button>
                <button type="button" className="a-btn a-btn--danger-text" onClick={() => setDeleting(open)}>
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            </aside>
          ) : null}
        </div>
      ) : (
        <div className="a-card">
          <Empty>No messages yet. Messages from the contact form appear here.</Empty>
        </div>
      )}

      {deleting ? (
        <Dialog
          title="Delete this message?"
          text={`From ${deleting.name}. This can’t be undone.`}
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            await deleteMessage(deleting.id); // an error stays in the dialog
            select(null);
            showToast('Message deleted');
          }}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}
