import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Send } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { useDbVersion } from '../../lib/db.js';
import { getSubscribers } from '../../lib/newsletter.js';
import { Dialog, Field, PageHead } from '../ui.jsx';
import { adminApi, apiAvailable } from '../server.js';
import { knownCustomers } from '../coupons.js';
import EmailsInput from '../EmailsInput.jsx';
import {
  previewNewsletter,
  resumeNewsletter,
  saveNewsletterDraft,
  sendNewsletter,
  sendNewsletterDraft,
  sendTestNewsletter,
  updateNewsletter,
  useNewsletterEmails,
} from '../newsletterEmails.js';
import { ConnectServer } from './Coupons.jsx';

const EMPTY = { subject: '', message: '', buttonLabel: '', buttonUrl: '', audience: 'subscribers', emails: [] };

const AUDIENCES = [
  ['subscribers', 'Subscribers', 'People who signed up for the newsletter.'],
  ['customers', 'Customers', 'Everyone with an account on the website, subscribed or not.'],
  ['everyone', 'Everyone', 'Subscribers and customers together. Each person gets it once.'],
  ['chosen', 'Chosen people', 'Only the emails you add.'],
];

const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`;

function validate(f) {
  const e = {};
  if (!f.subject.trim()) e.subject = 'Write a subject.';
  if (!f.message.trim()) e.message = 'Write a message.';
  if (f.buttonLabel.trim() && !f.buttonUrl.trim()) e.buttonUrl = 'Add the link the button opens.';
  if (f.buttonUrl.trim() && !f.buttonLabel.trim()) e.buttonLabel = 'Write the button’s text.';
  if (f.audience === 'chosen' && !f.emails.length) e.emails = 'Add at least one email.';
  if (f.buttonUrl.trim() && !/^(https?:\/\/\S+|\/\S*)$/i.test(f.buttonUrl.trim()))
    e.buttonUrl = 'Use a full link (https://…) or a page of the website (/collections/sale).';
  return e;
}

const fieldErrors = (err) =>
  Object.fromEntries(Object.entries(err.data?.fields ?? {}).map(([key, messages]) => [key, messages[0]]));

function Back({ title }) {
  return (
    <>
      <Link to="/admin/newsletter" className="a-back">
        <ChevronLeft size={16} /> Newsletter
      </Link>
      <PageHead title={title} />
    </>
  );
}

export default function NewsletterWrite() {
  const { id } = useParams();
  const { emails, loading, connected, reload } = useNewsletterEmails();
  const existing = id ? emails.find((e) => e.id === id) : null;
  if (!apiAvailable) return <Back title="Newsletter emails need the server" />;
  if (!connected)
    return (
      <>
        <Back title="Write an email" />
        <ConnectServer onConnected={reload} text="Newsletter emails are sent by the server. Enter your admin password to write one." />
      </>
    );
  if (id && !existing) return <Back title={loading ? 'Loading…' : 'Email not found'} />;
  if (existing && !['draft', 'stopped'].includes(existing.status)) {
    return <Back title={existing.status === 'sending' ? 'Stop it before changing it' : 'This email has already gone to everyone'} />;
  }
  return <Writer key={existing?.id ?? 'new'} existing={existing} />;
}

function Writer({ existing }) {
  useDbVersion();
  const [counts, setCounts] = useState(null);
  const suggestions = useMemo(() => knownCustomers(), []);
  const navigate = useNavigate();
  const { state } = useLocation();
  const { showToast } = useToast();
  const { sending } = useNewsletterEmails();
  const [form, setForm] = useState(() => {
    const from = existing ?? state?.from;
    return from
      ? {
          subject: from.subject,
          message: from.message,
          buttonLabel: from.buttonLabel,
          buttonUrl: from.buttonUrl,
          audience: from.audience ?? 'subscribers',
          emails: from.emails ?? [],
        }
      : EMPTY;
  });

  useEffect(() => {
    adminApi('/admin/newsletter/emails/audience')
      .then(setCounts)
      .catch(() => setCounts({ subscribers: getSubscribers().length, customers: 0, everyone: 0, optedOut: [] }));
  }, []);

  const optedOut = counts?.optedOut ?? [];
  const chosenOut = form.emails.filter((e) => optedOut.includes(e));
  const count = form.audience === 'chosen' ? form.emails.length - chosenOut.length : (counts?.[form.audience] ?? 0);
  const pick = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => (er[key] ? { ...er, [key]: undefined } : er));
  };
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [preview, setPreview] = useState('');
  const [testTo, setTestTo] = useState('');
  const [busy, setBusy] = useState('');
  const [confirming, setConfirming] = useState(false);

  const change = (key) => (e) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => (er[key] ? { ...er, [key]: undefined } : er));
  };

  useEffect(() => {
    if (!form.subject.trim() || !form.message.trim() || Object.keys(validate(form)).some((k) => k !== 'emails')) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      previewNewsletter(form, { signal: controller.signal })
        .then(({ html }) => setPreview(html))
        .catch(() => {});
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form]);

  const check = () => {
    const found = validate(form);
    setErrors(found);
    setFormError('');
    const first = Object.keys(found)[0];
    if (first) document.querySelector(`[name="${first}"], [data-field="${first}"] input`)?.focus();
    return !first;
  };

  const fail = (err) => {
    const fields = fieldErrors(err);
    if (Object.keys(fields).length) setErrors(fields);
    else setFormError(err.message);
  };

  const sendTest = async () => {
    if (busy || !check()) return;
    setBusy('test');
    try {
      const { sentTo } = await sendTestNewsletter(form, testTo.trim());
      showToast(`Test sent to ${sentTo}`);
    } catch (err) {
      fail(err);
    }
    setBusy('');
  };

  const askToSend = () => {
    if (busy || !check()) return;
    setConfirming(true);
  };

  const stopped = existing?.status === 'stopped';
  const rest = existing ? existing.pending + existing.failed : 0;

  const send = async () => {
    setBusy('send');
    try {
      if (stopped) {
        await updateNewsletter(existing.id, form);
        await resumeNewsletter(existing.id);
        showToast(`Sending to the ${rest} still waiting`);
      } else if (existing) {
        await updateNewsletter(existing.id, form);
        await sendNewsletterDraft(existing.id);
        showToast(`Sending to ${people(count)}`);
      } else {
        await sendNewsletter(form);
        showToast(`Sending to ${people(count)}`);
      }
      navigate('/admin/newsletter');
    } catch (err) {
      setBusy('');
      fail(err);
    }
  };

  const save = async () => {
    if (busy || !check()) return;
    setBusy('save');
    try {
      if (existing) await updateNewsletter(existing.id, form);
      else await saveNewsletterDraft(form);
      showToast(stopped ? 'Changes saved' : 'Draft saved');
      navigate('/admin/newsletter');
    } catch (err) {
      setBusy('');
      fail(err);
    }
  };

  const sendLabel = stopped
    ? `Send to the ${rest} still waiting`
    : `Send to ${people(count)}`;

  const ready = form.subject.trim() && form.message.trim();

  return (
    <>
      <Link to="/admin/newsletter" className="a-back">
        <ChevronLeft size={16} /> Newsletter
      </Link>
      <PageHead
        title={stopped ? 'Edit the stopped email' : existing ? 'Edit draft' : 'Write an email'}
        sub={
          stopped
            ? `${existing.sent} already got it. Your changes go to the ${rest} who haven’t yet.`
            : 'Each person gets their own copy, with a link to stop these emails.'
        }
      />

      <form className="a-form a-form--single" onSubmit={(e) => e.preventDefault()} noValidate>
        {stopped ? null : (
          <div className="a-card a-newsletter-audience">
            <h2 className="a-card__title">Who gets it</h2>
            <div className="a-segment" role="radiogroup" aria-label="Who gets it">
              {AUDIENCES.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={form.audience === value}
                  className={`a-segment__opt ${form.audience === value ? 'is-active' : ''}`}
                  onClick={() => pick('audience', value)}
                >
                  {label}
                  {value !== 'chosen' && counts ? ` (${counts[value]})` : ''}
                </button>
              ))}
            </div>
            <p className="a-muted a-small">{AUDIENCES.find(([value]) => value === form.audience)[2]}</p>
            {form.audience === 'chosen' ? (
              <div className="a-field" data-field="emails">
                <span className="a-field__label">Emails</span>
                <EmailsInput
                  value={form.emails}
                  onChange={(v) => pick('emails', v)}
                  suggestions={suggestions}
                  invalid={Boolean(errors.emails)}
                />
                {errors.emails ? (
                  <span className="a-field__error">{errors.emails}</span>
                ) : (
                  <span className="a-field__hint">Type or paste emails; customers and subscribers you know are suggested.</span>
                )}
              </div>
            ) : null}
            {form.audience === 'chosen' && chosenOut.length ? (
              <p className="a-muted a-small">
                {chosenOut.join(', ')} unsubscribed from these emails and won’t get it.
              </p>
            ) : optedOut.length && form.audience !== 'chosen' ? (
              <p className="a-muted a-small">
                {people(optedOut.length)} who unsubscribed are left out.
              </p>
            ) : null}
          </div>
        )}

        <div className="a-card a-form__main">
          <div className="a-form__grid">
            <Field label="Subject" error={errors.subject} wide hint="Write it in Albanian. It’s also the big title in the email.">
              <input name="subject" value={form.subject} onChange={change('subject')} maxLength={150} placeholder="p.sh. Koleksioni i ri ka ardhur" />
            </Field>
            <Field label="Message" error={errors.message} wide hint="An empty line starts a new paragraph.">
              <textarea
                name="message"
                rows={9}
                value={form.message}
                onChange={change('message')}
                maxLength={10000}
                placeholder={'p.sh. Përshëndetje!\n\nStolitë e reja prej ari dhe argjendi janë në faqe…'}
              />
            </Field>
            <Field label="Button text (optional)" error={errors.buttonLabel}>
              <input name="buttonLabel" value={form.buttonLabel} onChange={change('buttonLabel')} maxLength={40} placeholder="p.sh. Shiko koleksionin" />
            </Field>
            <Field label="Button link" error={errors.buttonUrl} hint="A page of the website, like /collections/sale, or a full link.">
              <input name="buttonUrl" value={form.buttonUrl} onChange={change('buttonUrl')} maxLength={500} placeholder="/collections" />
            </Field>
          </div>
        </div>

        <div className="a-card">
          <h2 className="a-card__title">Preview</h2>
          {ready && preview ? (
            <iframe className="a-mail-preview" title="Email preview" srcDoc={preview} sandbox="" />
          ) : (
            <p className="a-muted a-small">Write a subject and a message to see the email.</p>
          )}
        </div>

        <div className="a-card a-newsletter-send">
          <div className="a-form__grid">
            <Field label="Send a test first" hint="Empty: to the store’s email. Test emails say “[Provë]” in the subject.">
              <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="Store email" autoComplete="email" />
            </Field>
            <div className="a-newsletter-send__test">
              <button type="button" className="a-btn" onClick={sendTest} disabled={Boolean(busy)}>
                {busy === 'test' ? 'Sending test…' : 'Send test'}
              </button>
            </div>
          </div>
          {formError ? (
            <p className="a-field__error" role="alert">
              {formError}
            </p>
          ) : null}
          <p className="a-muted a-small">
            Emails go out one at a time, about 40 a minute, and you can follow them on the Newsletter page. Gmail sends at most
            about 500 emails a day: if it stops, send the rest the next day.
          </p>
          <div className="a-form__actions">
            <Link to="/admin/newsletter" className="a-btn">
              Cancel
            </Link>
            <button type="button" className="a-btn" onClick={save} disabled={Boolean(busy)}>
              {busy === 'save' ? 'Saving…' : stopped ? 'Save changes' : 'Save draft'}
            </button>
            <button
              type="button"
              className="a-btn a-btn--primary"
              onClick={askToSend}
              disabled={Boolean(busy) || sending || (stopped ? !rest : !count)}
            >
              <Send size={16} /> {busy === 'send' ? 'Starting…' : sending ? 'Another email is sending' : sendLabel}
            </button>
          </div>
        </div>
      </form>

      {confirming ? (
        <Dialog
          title={stopped ? `Send it to the ${rest} still waiting?` : `Send this email to ${people(count)}?`}
          text={`“${form.subject.trim()}”. You can stop it while it’s sending, but emails already sent can’t be taken back.`}
          confirmLabel="Send"
          onConfirm={send}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </>
  );
}
