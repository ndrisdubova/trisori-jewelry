import { useId, useState } from 'react';
import { Check } from 'lucide-react';
import { subscribe } from '../lib/newsletter.js';
import { useI18n } from '../i18n/index.jsx';

// Newsletter sign-up, shown in the footer of every page.
export default function NewsletterForm() {
  const id = useId();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', message: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: 'sending', message: '' });
    try {
      const result = await subscribe(email, 'footer');
      setState({
        status: 'done',
        message: result === 'already' ? t('You’re already subscribed. Thank you!') : t('Thank you! You’re subscribed.'),
      });
      setEmail('');
    } catch (err) {
      setState({ status: 'error', message: t(err.message) });
    }
  };

  return (
    <form className="newsletter" onSubmit={submit} noValidate>
      <label htmlFor={`${id}-email`} className="footer__title">
        {t('Newsletter')}
      </label>
      <p className="newsletter__text">{t('New pieces and stories. No spam, ever.')}</p>
      <div className="newsletter__row">
        <input
          id={`${id}-email`}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t('Your email')}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state.status !== 'sending') setState({ status: 'idle', message: '' });
          }}
          aria-invalid={state.status === 'error' || undefined}
          aria-describedby={`${id}-msg`}
        />
        <button type="submit" disabled={state.status === 'sending'}>
          {state.status === 'sending' ? t('Subscribing…') : t('Subscribe')}
        </button>
      </div>
      <p id={`${id}-msg`} className={`newsletter__msg is-${state.status}`} aria-live="polite">
        {state.status === 'done' ? <Check size={15} /> : null}
        {state.message}
      </p>
    </form>
  );
}
