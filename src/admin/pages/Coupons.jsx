import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Pencil, Plus, Search, Send, Trash2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { Dialog, Empty, Field, PageHead, Toggle } from '../ui.jsx';
import { date } from '../format.js';
import { apiAvailable, connectServer } from '../server.js';
import { deleteCoupon, describe, isExpired, knownCustomers, sendCoupon, updateCoupon, useCoupons } from '../coupons.js';
import EmailsInput from '../EmailsInput.jsx';

export default function Coupons() {
  const { coupons, loading, error, connected, reload, replace, drop } = useCoupons();
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(null);
  const [removing, setRemoving] = useState(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return coupons;
    return coupons.filter(
      (c) => c.code.toLowerCase().includes(q) || c.note.toLowerCase().includes(q) || c.customers.some((e) => e.includes(q))
    );
  }, [coupons, query]);

  const toggleActive = async (c, active) => {
    try {
      replace(await updateCoupon(c.id, { active }));
      showToast(`${c.code} ${active ? 'switched on' : 'switched off'}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const head = (
    <PageHead title="Coupons" sub="Discount codes for everyone, or only for the customers you choose.">
      {connected ? (
        <Link to="/admin/coupons/new" className="a-btn a-btn--primary">
          <Plus size={16} /> New coupon
        </Link>
      ) : null}
    </PageHead>
  );

  if (!apiAvailable) {
    return (
      <>
        {head}
        <div className="a-card">
          <h2 className="a-card__title">Coupons need the server</h2>
          <p className="a-muted">
            Coupons are kept in the database, so every customer sees them on any device. This website isn’t connected to
            the server yet: set <code>VITE_API_URL</code> to the server’s address and publish again.
          </p>
        </div>
      </>
    );
  }

  if (!connected) {
    return (
      <>
        {head}
        <ConnectServer onConnected={reload} />
      </>
    );
  }

  return (
    <>
      {head}

      <div className="a-toolbar">
        <label className="a-search">
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search codes, notes, emails" aria-label="Search coupons" />
        </label>
      </div>

      {error ? (
        <div className="a-card a-alert" role="alert">
          {error}{' '}
          <button type="button" className="a-btn a-btn--small" onClick={reload}>
            Try again
          </button>
        </div>
      ) : null}

      <div className="a-card a-card--flush">
        {loading && !coupons.length ? (
          <Empty>Loading…</Empty>
        ) : shown.length ? (
          <table className="a-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th className="a-hide-sm">For</th>
                <th className="a-hide-sm">Used</th>
                <th className="a-hide-sm">Ends</th>
                <th>On</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/admin/coupons/${c.id}`} className="a-code">
                      {c.code}
                    </Link>
                    {c.note ? <span className="a-muted a-small a-block">{c.note}</span> : null}
                  </td>
                  <td>{describe(c)}</td>
                  <td className="a-hide-sm">
                    {c.customers.length ? (
                      <span title={c.customers.join('\n')}>
                        {c.customers.length === 1 ? c.customers[0] : `${c.customers.length} customers`}
                      </span>
                    ) : (
                      <span className="a-muted">Everyone</span>
                    )}
                    {c.sent.length ? (
                      <span className="a-muted a-small a-block">
                        <Mail size={12} /> Emailed {c.sent.length === 1 ? 'once' : `${c.sent.length} times`}
                      </span>
                    ) : null}
                  </td>
                  <td className="a-hide-sm">
                    {c.uses.length ? (
                      <span title={c.uses.map((u) => `${u.email} · ${u.orderId}`).join('\n')}>{c.uses.length}</span>
                    ) : (
                      <span className="a-muted">0</span>
                    )}
                  </td>
                  <td className="a-hide-sm">
                    {isExpired(c) ? (
                      <span className="a-pill is-warn">Expired</span>
                    ) : c.expiresAt ? (
                      date(c.expiresAt)
                    ) : (
                      <span className="a-muted">No end</span>
                    )}
                  </td>
                  <td>
                    <Toggle checked={c.active} onChange={(on) => toggleActive(c, on)} label={`${c.code} on`} />
                  </td>
                  <td className="a-actions">
                    <button
                      type="button"
                      className="a-icon-btn"
                      onClick={() => setSending(c)}
                      aria-label={`Email ${c.code}`}
                      title="Email to customers"
                      disabled={!c.active || isExpired(c)}
                    >
                      <Send size={16} />
                    </button>
                    <Link to={`/admin/coupons/${c.id}`} className="a-icon-btn" aria-label={`Edit ${c.code}`} title="Edit">
                      <Pencil size={16} />
                    </Link>
                    <button
                      type="button"
                      className="a-icon-btn a-icon-btn--danger"
                      onClick={() => setRemoving(c)}
                      aria-label={`Delete ${c.code}`}
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>
            {coupons.length ? 'No coupons match.' : 'No coupons yet. Make one with “New coupon”: for everyone, or only for chosen customers.'}
          </Empty>
        )}
      </div>

      {sending ? (
        <SendDialog
          coupon={sending}
          onClose={() => setSending(null)}
          onSent={(coupon, sent, failed) => {
            replace(coupon);
            showToast(
              failed.length
                ? `Sent to ${sent.length}. Couldn’t send to ${failed.join(', ')}`
                : `${coupon.code} emailed to ${sent.length === 1 ? sent[0] : `${sent.length} customers`}`
            );
          }}
        />
      ) : null}

      {removing ? (
        <Dialog
          title={`Delete ${removing.code}?`}
          text="Customers won’t be able to use it any more. Orders that already used it keep their discount."
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            await deleteCoupon(removing.id);
            drop(removing.id);
            showToast(`${removing.code} deleted`);
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

// When the admin isn't signed in on the server (it was off at sign-in, or 8 hours have passed).
export function ConnectServer({ onConnected }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError('');
    try {
      await connectServer(password);
      onConnected?.();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="a-card a-connect" onSubmit={submit}>
      <h2 className="a-card__title">Connect to the server</h2>
      <p className="a-muted a-small">Coupons are kept on the server. Enter your admin password to manage them.</p>
      <Field label="Admin password" error={error}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus />
      </Field>
      <button type="submit" className="a-btn a-btn--primary" disabled={!password || busy}>
        {busy ? 'Connecting…' : 'Connect'}
      </button>
    </form>
  );
}

// Emails a coupon. A personal coupon goes to its own customers (all ticked to start with);
// a coupon for everyone goes to the emails the admin types.
export function SendDialog({ coupon, onClose, onSent }) {
  const id = useId();
  const personal = coupon.customers.length > 0;
  const [picked, setPicked] = useState(() => (personal ? coupon.customers : []));
  const [lang, setLang] = useState('sq');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const suggestions = useMemo(() => (personal ? [] : knownCustomers()), [personal]);
  const sentAt = useMemo(() => {
    const m = new Map();
    for (const s of coupon.sent) m.set(s.email, Math.max(m.get(s.email) ?? 0, s.at));
    return m;
  }, [coupon.sent]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const submit = async (e) => {
    e.preventDefault();
    if (!picked.length) {
      setError('Choose at least one customer.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { coupon: updated, sent, failed } = await sendCoupon(coupon.id, { emails: picked, lang, message });
      onSent(updated, sent, failed);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="a-dialog" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="a-dialog__box a-dialog__box--wide" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} onSubmit={submit}>
        <h2 id={`${id}-t`} className="a-dialog__title">
          Email {coupon.code}
        </h2>
        <p className="a-dialog__text">
          {describe(coupon)}. Each customer gets their own email with the code and a “Shop now” button that adds it at checkout.
        </p>

        {personal ? (
          <fieldset className="a-checks">
            <legend className="a-field__label">To</legend>
            {coupon.customers.map((email) => (
              <label key={email} className="a-check">
                <input
                  type="checkbox"
                  checked={picked.includes(email)}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, email] : p.filter((x) => x !== email)))}
                />
                <span>{email}</span>
                {sentAt.has(email) ? <span className="a-muted a-small">sent {date(sentAt.get(email))}</span> : null}
              </label>
            ))}
          </fieldset>
        ) : (
          <div className="a-field">
            <span className="a-field__label">To</span>
            <EmailsInput value={picked} onChange={setPicked} suggestions={suggestions} />
            <span className="a-field__hint">Type or paste emails. Anyone can use this code, so it works for all of them.</span>
          </div>
        )}

        <div className="a-field">
          <span className="a-field__label">Language of the email</span>
          <div className="a-segment" role="radiogroup" aria-label="Language of the email">
            {[
              ['sq', 'Albanian'],
              ['en', 'English'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={lang === value}
                className={`a-segment__opt ${lang === value ? 'is-active' : ''}`}
                onClick={() => setLang(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <Field label="Your message (optional)" hint="Shown above the code, e.g. “Happy birthday, Ana!”. Empty: a short greeting.">
          <textarea rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>

        {error ? <p className="a-field__error">{error}</p> : null}
        <div className="a-dialog__actions">
          <button type="button" className="a-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="a-btn a-btn--primary" disabled={busy || !picked.length}>
            <Send size={15} />{' '}
            {busy ? 'Sending…' : picked.length === 1 ? 'Send to 1 customer' : picked.length ? `Send to ${picked.length} customers` : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}
