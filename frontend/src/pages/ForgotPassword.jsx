import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

export default function ForgotPassword() {
  const { t } = useI18n();
  useTitle('Forgot password');
  const { requestPasswordReset } = useAuth();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      setSentTo(await requestPasswordReset(email));
    } catch (err) {
      setError(t(err.message, err.vars));
    }
    setLoading(false);
  };

  if (sentTo) {
    return (
      <AuthLayout title={t('Check your email.')} subtitle={t('If an account exists for {email}, we’ve sent it a link to choose a new password.', { email: sentTo })}>
        <div className="auth__sent">
          <p>{t('The link works for 1 hour. If you can’t find the email, look in your spam folder.')}</p>
          <Link to="/login" className="btn btn--dark btn--block btn--tall">
            {t('Back to sign in')}
          </Link>
        </div>
        <p className="auth__switch">
          {t('Didn’t get it?')}{' '}
          <button type="button" className="link-inline link-button" onClick={() => setSentTo('')}>
            {t('Send it again')}
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('Forgot your password?')} subtitle={t('Enter your email and we’ll send you a link to choose a new one.')}>
      <form className="auth__fields" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">{t('Email')}</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('you@example.com')}
          />
        </label>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn--dark btn--block btn--tall" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? t('Sending…') : t('Send link')}
        </button>
      </form>
      <p className="auth__switch">
        {t('Remembered it?')}{' '}
        <Link to="/login" className="link-inline">
          {t('Sign in')}
        </Link>
      </p>
    </AuthLayout>
  );
}
