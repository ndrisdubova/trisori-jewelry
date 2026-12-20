import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { Field, PageHead, Toggle } from '../ui.jsx';
import { apiAvailable } from '../server.js';
import {
  createCoupon,
  describe,
  fromDateInput,
  knownCustomers,
  sendCoupon,
  toDateInput,
  updateCoupon,
  useCoupons,
} from '../coupons.js';
import EmailsInput from '../EmailsInput.jsx';
import { ConnectServer } from './Coupons.jsx';

const EMPTY = {
  forWhom: 'chosen', // 'chosen' customers only, or 'everyone'
  customers: [],
  type: 'percent',
  value: '',
  minSubtotal: '',
  ends: '',
  code: '',
  oncePerCustomer: true,
  active: true,
  note: '',
  // Only when creating a coupon for chosen customers:
  emailNow: true,
  lang: 'sq',
  message: '',
};

const fromCoupon = (c) => ({
  ...EMPTY,
  forWhom: c.customers.length ? 'chosen' : 'everyone',
  customers: c.customers,
  type: c.type,
  value: String(c.value),
  minSubtotal: c.minSubtotal ? String(c.minSubtotal) : '',
  ends: toDateInput(c.expiresAt),
  code: c.code,
  oncePerCustomer: c.oncePerCustomer,
  active: c.active,
  note: c.note,
  emailNow: false,
});

function validate(f) {
  const e = {};
  if (f.forWhom === 'chosen' && !f.customers.length) e.customers = 'Add at least one customer’s email.';
  const value = Number(f.value);
  if (!(value > 0)) e.value = 'Enter an amount above 0.';
  else if (f.type === 'percent' && value > 100) e.value = 'A percentage can’t be over 100.';
  if (f.minSubtotal !== '' && !(Number(f.minSubtotal) >= 0)) e.minSubtotal = 'Enter 0 or more, or leave it empty.';
  if (f.code.trim() && !/^[A-Za-z0-9][A-Za-z0-9-]{2,29}$/.test(f.code.trim()))
    e.code = 'Use 3 to 30 letters, numbers or dashes, or leave it empty.';
  if (f.ends && fromDateInput(f.ends) < Date.now()) e.ends = 'Pick today or a later day.';
  return e;
}

export default function CouponForm() {
  const { id } = useParams();
  const { coupons, loading, connected, reload, replace } = useCoupons();
  const existing = id ? coupons.find((c) => c.id === id) : null;

  if (!apiAvailable) return <Back title="Coupons need the server" />;
  if (!connected)
    return (
      <>
        <Back title={id ? 'Edit coupon' : 'New coupon'} />
        <ConnectServer onConnected={reload} />
      </>
    );
  if (id && !existing) return <Back title={loading ? 'Loading…' : 'Coupon not found'} />;
  // A new key once loaded, so the form starts from the coupon's values.
  return <Form key={existing?.id ?? 'new'} existing={existing} replace={replace} />;
}

function Back({ title }) {
  return (
    <>
      <Link to="/admin/coupons" className="a-back">
        <ChevronLeft size={16} /> Coupons
      </Link>
      <PageHead title={title} />
    </>
  );
}

function Form({ existing, replace }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState(() => (existing ? fromCoupon(existing) : EMPTY));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const suggestions = useMemo(() => knownCustomers(), []);
  const chosen = form.forWhom === 'chosen';

  const change = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => (er[key] ? { ...er, [key]: undefined } : er));
  };
  const set = (key) => (e) => change(key, e.target.value);

  const preview = Number(form.value) > 0 ? describe({ type: form.type, value: Number(form.value), minSubtotal: Number(form.minSubtotal) || 0 }) : '';

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) {
      document.querySelector(`[data-field="${Object.keys(found)[0]}"] input, [name="${Object.keys(found)[0]}"]`)?.focus();
      return;
    }
    const data = {
      type: form.type,
      value: Number(form.value),
      minSubtotal: Number(form.minSubtotal) || 0,
      expiresAt: fromDateInput(form.ends),
      customers: chosen ? form.customers : [],
      oncePerCustomer: form.oncePerCustomer,
      active: form.active,
      note: form.note.trim(),
      code: form.code.trim(),
    };
    setBusy(true);
    try {
      const saved = existing ? await updateCoupon(existing.id, data) : await createCoupon(data);
      replace(saved);
      let note = existing ? `${saved.code} saved` : `${saved.code} created`;
      if (!existing && chosen && form.emailNow) {
        try {
          const { sent, failed, coupon } = await sendCoupon(saved.id, { emails: saved.customers, lang: form.lang, message: form.message });
          replace(coupon);
          note += failed.length
            ? `. Emailed ${sent.length}, couldn’t email ${failed.join(', ')}`
            : ` and emailed to ${sent.length === 1 ? sent[0] : `${sent.length} customers`}`;
        } catch (err) {
          note += `, but the email couldn’t be sent: ${err.message}`;
        }
      }
      showToast(note);
      navigate('/admin/coupons');
    } catch (err) {
      setBusy(false);
      const fields = err.data?.fields;
      if (fields?.code) setErrors((er) => ({ ...er, code: fields.code[0] }));
      else if (fields?.value) setErrors((er) => ({ ...er, value: fields.value[0] }));
      else setFormError(err.message);
    }
  };

  return (
    <>
      <Link to="/admin/coupons" className="a-back">
        <ChevronLeft size={16} /> Coupons
      </Link>
      <PageHead title={existing ? existing.code : 'New coupon'} sub={existing ? describe(existing) : undefined} />

      <form className="a-form a-form--single" onSubmit={submit} noValidate>
        <div className="a-card a-form__main">
          <div className="a-section a-section--first">
            <div>
              <h2 className="a-card__title">Who can use it</h2>
              <p className="a-muted a-small">
                {chosen
                  ? 'Only these customers, signed in with these emails.'
                  : 'Anyone who has the code, e.g. one you share on Instagram.'}
              </p>
            </div>
            <div className="a-segment" role="radiogroup" aria-label="Who can use it">
              {[
                ['chosen', 'Chosen customers'],
                ['everyone', 'Everyone'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={form.forWhom === value}
                  className={`a-segment__opt ${form.forWhom === value ? 'is-active' : ''}`}
                  onClick={() => change('forWhom', value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {chosen ? (
              <div className="a-field" data-field="customers">
                <span className="a-field__label">Customers’ emails</span>
                <EmailsInput
                  value={form.customers}
                  onChange={(v) => change('customers', v)}
                  suggestions={suggestions}
                  invalid={Boolean(errors.customers)}
                />
                {errors.customers ? (
                  <span className="a-field__error">{errors.customers}</span>
                ) : (
                  <span className="a-field__hint">
                    The email each customer signs in with. Type or paste several; customers you know are suggested.
                  </span>
                )}
              </div>
            ) : null}
          </div>

          <div className="a-section">
            <h2 className="a-card__title">Discount</h2>
            <div className="a-form__grid">
              <Field label="Kind">
                <select name="type" value={form.type} onChange={set('type')}>
                  <option value="percent">Percent off (%)</option>
                  <option value="fixed">Amount off (EUR)</option>
                </select>
              </Field>
              <Field label={form.type === 'percent' ? 'Percent off' : 'Euros off'} error={errors.value}>
                <input
                  name="value"
                  type="number"
                  min="1"
                  max={form.type === 'percent' ? 100 : undefined}
                  step="1"
                  inputMode="decimal"
                  value={form.value}
                  onChange={set('value')}
                  placeholder={form.type === 'percent' ? '15' : '20'}
                />
              </Field>
              <Field label="Minimum order (EUR)" error={errors.minSubtotal} hint="Optional. Empty: any order.">
                <input name="minSubtotal" type="number" min="0" step="1" inputMode="decimal" value={form.minSubtotal} onChange={set('minSubtotal')} placeholder="Any order" />
              </Field>
              <Field label="Ends on" error={errors.ends} hint="Optional. Works until the end of that day.">
                <input name="ends" type="date" value={form.ends} onChange={set('ends')} min={new Date().toISOString().slice(0, 10)} />
              </Field>
            </div>
            {preview ? <p className="a-coupon-preview">{preview}</p> : null}
          </div>

          <div className="a-section">
            <h2 className="a-card__title">Code</h2>
            <div className="a-form__grid">
              <Field label="Code" error={errors.code} hint={existing ? 'Changing it stops the old code working.' : 'Empty: one is made for you, like TR-7K3P9Q.'}>
                <input
                  name="code"
                  value={form.code}
                  onChange={(e) => change('code', e.target.value.toUpperCase().replace(/\s/g, ''))}
                  placeholder="Made for you"
                  maxLength={30}
                  autoCapitalize="characters"
                  autoComplete="off"
                />
              </Field>
              <Field label="Note (only you see it)">
                <input name="note" value={form.note} onChange={set('note')} maxLength={200} placeholder="e.g. Birthday, loyal customer" />
              </Field>
            </div>
            <div className="a-setting a-setting--inline">
              <div>
                <strong>Once per customer</strong>
                <p className="a-muted a-small">Each customer can use it on one order.</p>
              </div>
              <Toggle checked={form.oncePerCustomer} onChange={(v) => change('oncePerCustomer', v)} label="Once per customer" />
            </div>
            <div className="a-setting a-setting--inline">
              <div>
                <strong>On</strong>
                <p className="a-muted a-small">Switched off, the code stops working until you switch it on again.</p>
              </div>
              <Toggle checked={form.active} onChange={(v) => change('active', v)} label="Coupon on" />
            </div>
          </div>

          {!existing && chosen ? (
            <div className="a-section">
              <div className="a-section__head">
                <div>
                  <h2 className="a-card__title">Email it to them now</h2>
                  <p className="a-muted a-small">Each customer gets the code and a “Shop now” button that adds it at checkout.</p>
                </div>
                <Toggle checked={form.emailNow} onChange={(v) => change('emailNow', v)} label="Email it now" />
              </div>
              {form.emailNow ? (
                <div className="a-form__grid">
                  <div className="a-field">
                    <span className="a-field__label">Language</span>
                    <div className="a-segment" role="radiogroup" aria-label="Language of the email">
                      {[
                        ['sq', 'Albanian'],
                        ['en', 'English'],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={form.lang === value}
                          className={`a-segment__opt ${form.lang === value ? 'is-active' : ''}`}
                          onClick={() => change('lang', value)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Field label="Your message (optional)" wide hint="Shown above the code. Empty: a short greeting.">
                    <textarea rows={3} maxLength={1000} value={form.message} onChange={set('message')} placeholder="e.g. Happy birthday, Ana!" />
                  </Field>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <aside className="a-form__side">
          {formError ? (
            <p className="a-card a-alert" role="alert">
              {formError}
            </p>
          ) : null}
          <div className="a-form__actions">
            <Link to="/admin/coupons" className="a-btn">
              Cancel
            </Link>
            <button type="submit" className="a-btn a-btn--primary" disabled={busy}>
              {busy
                ? 'Saving…'
                : existing
                  ? 'Save changes'
                  : chosen && form.emailNow
                    ? 'Create and email'
                    : 'Create coupon'}
            </button>
          </div>
        </aside>
      </form>
    </>
  );
}
