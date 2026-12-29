import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useTitle from '../lib/useTitle.js';
import { safeNext } from '../lib/format.js';
import { useI18n } from '../i18n/index.jsx';

export default function Login() {
  const { t } = useI18n();
  useTitle('Sign in');
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user && !loading) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn({ email, password });
      navigate(next, { replace: true });
    } catch (err) {
      setError(t(err.message, err.vars));
      setLoading(false);
    }
  };

  return (
    <AuthLayout title={t('Welcome back.')} subtitle={t('Sign in to shop, check out and track your orders.')}>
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
        <label className="field">
          <span className="field__label">{t('Password')}</span>
          <PasswordInput
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('Your password')}
          />
        </label>
        <Link
          to={`/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`}
          className="link-inline auth__forgot"
        >
          {t('Forgot your password?')}
        </Link>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn--dark btn--block btn--tall" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? t('Signing in…') : t('Sign In')}
        </button>
      </form>
      <p className="auth__switch">
        {t('New to Trisori?')}{' '}
        <Link to={`/signup${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="link-inline">
          {t('Create an account')}
        </Link>
      </p>
    </AuthLayout>
  );
}
