import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { sendMessage } from '../lib/messages.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SITE } from '../site.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

const REASONS = ['A question about a piece', 'Sizing', 'Care & repairs', 'Something else'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({ label, error, optional, children, wide }) {
  const { t } = useI18n();
  return (
    <label className={`field ${wide ? 'field--wide' : ''} ${error ? 'has-error' : ''}`}>
      <span className="field__label">
        {t(label)} {optional ? <span className="muted">{t('(optional)')}</span> : null}
      </span>
      {children}
      {error ? <span className="field__error">{error}</span> : null}
    </label>
  );
}

export default function Contact() {
  const { t } = useI18n();
  useTitle('Contact');
  const [params] = useSearchParams();
  const initialPiece = params.get('piece') ?? '';
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: '',
    reason: REASONS[0],
    piece: initialPiece,
    message: '',
    website: '', // hidden spam trap: people never see it, bots fill it in
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [sendError, setSendError] = useState('');

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const er = {};
    if (!form.name.trim()) er.name = t('Please enter your name.');
    if (!EMAIL_RE.test(form.email.trim())) er.email = t('Please enter a valid email address.');
    if (!form.message.trim()) er.message = t('Please write a short message.');
    setErrors(er);
    if (Object.keys(er).length) {
      document.querySelector(`[name="${Object.keys(er)[0]}"]`)?.focus();
      return;
    }
    if (form.website) {
      setStatus('sent'); // a bot filled the trap: quietly drop it
      return;
    }
    setStatus('sending');
    setSendError('');
    try {
      await sendMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        reason: form.reason,
        piece: form.piece.trim(),
        message: form.message.trim(),
      });
      setStatus('sent');
    } catch (err) {
      setSendError(t(err.message));
      setStatus('error');
    }
  };

  const reset = () => {
    setForm((f) => ({ ...f, piece: '', message: '' }));
    setStatus('idle');
  };

  return (
    <section className="section section--page">
      <div className="container">
        <header className="page-head">
          <h1 className="h1">{t('Contact us.')}</h1>
          <p className="lead muted">
            {t('Questions about a piece, sizing or caring for your jewelry? We’d love to hear from you.')}
          </p>
        </header>

        <div className="contact">
          <div className="contact__form-wrap">
            {status === 'sent' ? (
              <div className="sent" role="status">
                <div className="sent__badge">
                  <Check size={36} strokeWidth={2.5} />
                </div>
                <h2 className="h2">{t('Thank you, {name}.', { name: form.name.trim().split(/\s+/)[0] })}</h2>
                <p className="muted">
                  {t('Your message has been sent. We’ll reply to {email} as soon as we can.', { email: form.email.trim() })}
                </p>
                <button type="button" className="btn btn--outline" onClick={reset}>
                  {t('Send another message')}
                </button>
              </div>
            ) : (
              <form className={`form ${status === 'sending' ? 'is-sending' : ''}`} onSubmit={submit} noValidate>
                {status === 'error' ? (
                  <div className="form__alert field--wide" role="alert">
                    <AlertCircle size={20} />
                    <div>
                      <strong>{t('Your message wasn’t sent.')}</strong> {sendError} {t('You can also reach us at')}{' '}
                      <a className="link-inline" href={`tel:${SITE.phone.replace(/[^\d+]/g, '')}`}>
                        {SITE.phone}
                      </a>{' '}
                      {t('or')}{' '}
                      <a className="link-inline" href={`mailto:${SITE.email}`}>
                        {SITE.email}
                      </a>
                      .
                    </div>
                  </div>
                ) : null}
                <div className="trap" aria-hidden="true">
                  <label>
                    Website
                    <input
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website}
                      onChange={set('website')}
                    />
                  </label>
                </div>
                <Field label="Name" error={errors.name}>
                  <input name="name" value={form.name} onChange={set('name')} autoComplete="name" />
                </Field>
                <Field label="Email" error={errors.email}>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={set('email')}
                    autoComplete="email"
                  />
                </Field>
                <Field label="Phone" optional>
                  <input
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={set('phone')}
                    autoComplete="tel"
                  />
                </Field>
                <Field label="How can we help?">
                  <select name="reason" value={form.reason} onChange={set('reason')}>
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {t(r)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Piece" optional>
                  <input
                    name="piece"
                    value={form.piece}
                    onChange={set('piece')}
                    placeholder={t('e.g. Twist Ring')}
                  />
                </Field>
                <Field label="Message" error={errors.message} wide>
                  <textarea
                    name="message"
                    rows={6}
                    value={form.message}
                    onChange={set('message')}
                    placeholder={t('Tell us a little about what you’re looking for…')}
                  />
                </Field>
                <div className="form__footer">
                  <button type="submit" className="btn btn--dark" disabled={status === 'sending'}>
                    {status === 'sending' ? (
                      <>
                        <span className="spinner" aria-hidden="true" /> {t('Sending…')}
                      </>
                    ) : (
                      <>
                        <Send size={17} /> {t('Send message')}
                      </>
                    )}
                  </button>
                  <p className="small muted">{t('We usually reply within one working day.')}</p>
                </div>
              </form>
            )}
          </div>

          <aside className="contact__info">
            <div className="info-card">
              <h2 className="info-card__title">{t('Contact details')}</h2>
              <ul className="info-list">
                <li>
                  <MapPin size={20} strokeWidth={1.6} />
                  <span>
                    {SITE.address.map((l) => (
                      <span key={l} className="block">
                        {t(l)}
                      </span>
                    ))}
                  </span>
                </li>
                <li>
                  <Phone size={20} strokeWidth={1.6} />
                  <a href={`tel:${SITE.phone.replace(/[^\d+]/g, '')}`}>{SITE.phone}</a>
                </li>
                <li>
                  <Mail size={20} strokeWidth={1.6} />
                  <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
                </li>
              </ul>
            </div>
            <div className="info-card">
              <h2 className="info-card__title">
                <Clock size={18} strokeWidth={1.8} /> {t('Opening hours')}
              </h2>
              <dl className="hours">
                {SITE.hours.map((h) => (
                  <div key={h.days}>
                    <dt>{t(h.days)}</dt>
                    <dd>{t(h.time)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
