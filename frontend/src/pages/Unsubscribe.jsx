import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { api } from '../lib/api.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

export default function Unsubscribe() {
  const { t } = useI18n();
  useTitle('Unsubscribe');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState(/^[0-9a-f]{32}$/.test(token) ? 'ask' : 'not_found');
  const [error, setError] = useState('');

  const confirm = async () => {
    setState('working');
    setError('');
    try {
      const { result } = await api('/newsletter/unsubscribe', { method: 'POST', body: { token } });
      setState(result === 'removed' ? 'done' : 'not_found');
    } catch {
      setError(t('Something went wrong. Please try again.'));
      setState('ask');
    }
  };

  const home = (
    <Link to="/" className="btn btn--dark btn--block btn--tall">
      {t('Back to home')}
    </Link>
  );

  if (state === 'done') {
    return (
      <AuthLayout
        title={t('You’re unsubscribed.')}
        subtitle={t('You won’t get our newsletter anymore. You can sign up again any time at the bottom of our website.')}
      >
        {home}
      </AuthLayout>
    );
  }

  if (state === 'not_found') {
    return (
      <AuthLayout title={t('This link is no longer valid.')} subtitle={t('You may already be unsubscribed.')}>
        {home}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t('Stop the newsletter emails?')}
      subtitle={t('You won’t get our newsletter anymore. Emails about your orders still arrive as usual.')}
    >
      <div className="auth__fields">
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="button" className="btn btn--dark btn--block btn--tall" onClick={confirm} disabled={state === 'working'}>
          {state === 'working' ? <span className="spinner" aria-hidden="true" /> : null}
          {state === 'working' ? t('Unsubscribing…') : t('Unsubscribe')}
        </button>
      </div>
      <p className="auth__switch">
        <Link to="/" className="link-inline">
          {t('Keep getting them')}
        </Link>
      </p>
    </AuthLayout>
  );
}
