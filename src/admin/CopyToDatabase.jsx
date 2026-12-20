import { useMemo, useState } from 'react';
import { DatabaseZap } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';
import { ONLINE } from '../lib/db.js';
import { isCustomCatalog } from '../lib/catalog.js';
import { useServerToken } from './server.js';
import { copyToDatabase, dismissCopy, hasLocalData, localSummary, useCopiedAt } from './copyToDatabase.js';
import { Dialog } from './ui.jsx';
import { dateTime } from './format.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// "Copy this browser's data to the database". `reminder`: the dashboard's version, shown only
// until it is done (or dismissed); otherwise the Settings card.
export default function CopyToDatabase({ reminder = false }) {
  const { showToast } = useToast();
  const connected = Boolean(useServerToken());
  const copied = useCopiedAt();
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState('');
  const summary = useMemo(() => localSummary(), [copied]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ONLINE || !connected) return null;
  const any = hasLocalData();
  if (reminder && (copied || !any)) return null;

  const parts = [
    summary.customProducts && plural(summary.products, 'product', 'products'),
    summary.orders && plural(summary.orders, 'order', 'orders'),
    summary.messages && plural(summary.messages, 'message', 'messages'),
    summary.subscribers && plural(summary.subscribers, 'newsletter sign-up', 'newsletter sign-ups'),
    summary.users && plural(summary.users, 'customer account', 'customer accounts'),
  ].filter(Boolean);
  const replacesProducts = summary.customProducts && isCustomCatalog();

  const run = async () => {
    setProgress('Starting…');
    try {
      const r = await copyToDatabase({ initialized: isCustomCatalog(), onProgress: setProgress });
      const added = [
        r.products && plural(r.products, 'product', 'products'),
        r.orders?.added && plural(r.orders.added, 'order', 'orders'),
        r.messages?.added && plural(r.messages.added, 'message', 'messages'),
        r.subscribers?.added && plural(r.subscribers.added, 'sign-up', 'sign-ups'),
        r.users?.added && plural(r.users.added, 'account', 'accounts'),
      ].filter(Boolean);
      showToast(added.length ? `Copied to the database: ${added.join(', ')}` : 'Everything was already in the database');
    } finally {
      setProgress('');
    }
  };

  return (
    <section className={`a-card a-setting ${reminder ? 'a-copy-reminder' : ''}`}>
      <div>
        <h2 className="a-card__title">
          {reminder ? <DatabaseZap size={17} className="a-copy-reminder__icon" /> : null}
          {reminder ? 'Copy this browser’s data to the database' : 'Database'}
        </h2>
        <p className="a-muted a-small">
          {any
            ? `This browser has data saved before the database: ${parts.join(', ')}. Copy it so it’s saved for good and every device sees it.`
            : 'Everything you add is saved in the database. This browser has nothing older to copy.'}
          {copied > 0 ? ` Copied ${dateTime(copied)}.` : ''}
        </p>
        {progress ? <p className="a-small a-copy-progress">{progress}</p> : null}
      </div>
      {any ? (
        <div className="a-setting__control">
          {reminder ? (
            <button type="button" className="a-btn" onClick={dismissCopy} disabled={Boolean(progress)}>
              Not now
            </button>
          ) : null}
          <button type="button" className="a-btn a-btn--primary" onClick={() => setConfirming(true)} disabled={Boolean(progress)}>
            {progress ? 'Copying…' : copied > 0 ? 'Copy again' : 'Copy to database'}
          </button>
        </div>
      ) : null}

      {confirming ? (
        <Dialog
          title="Copy to the database?"
          text={
            (replacesProducts
              ? 'The products in the database are replaced by this browser’s products. '
              : '') +
            'Orders, messages, sign-ups and accounts are added; anything already there is skipped. Customers keep their passwords.'
          }
          confirmLabel="Copy"
          onConfirm={() => {
            // The dialog closes; progress shows on the card.
            run().catch((err) => showToast(`Couldn’t copy: ${err.message}`));
          }}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </section>
  );
}
