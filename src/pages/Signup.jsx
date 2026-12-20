import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { EMAIL_RE, safeNext } from '../lib/format.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

export default function Signup() {
  const { t } = useI18n();
  useTitle('Create account');
  const { user, signUp } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user && !loading) return <Navigate to={next} replace />;

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const er = {};
    if (!form.name.trim()) er.name = t('Please enter your name.');
    if (!EMAIL_RE.test(form.email.trim())) er.email = t('Please enter a valid email address.');
    if (form.password.length < 6) er.password = t('Use at least 6 characters.');
    if (form.confirm !== form.password) er.confirm = t('Passwords don’t match.');
    setErrors(er);
    if (Object.keys(er).length) return;
    setLoading(true);
    try {
      await signUp(form);
      navigate(next, { replace: true });
    } catch (err) {
      setFormError(t(err.message));
      setLoading(false);
    }
  };

  const field = (key, label, input) => (
    <label className={`field ${errors[key] ? 'has-error' : ''}`}>
      <span className="field__label">{t(label)}</span>
      {input}
      {errors[key] ? <span className="field__error">{errors[key]}</span> : null}
    </label>
  );

  return (
    <AuthLayout title={t('Create account.')} subtitle={t('Join Trisori to shop and follow your orders.')}>
      <form className="auth__fields" onSubmit={submit} noValidate>
        {field(
          'name',
          'Full name',
          <input name="name" autoComplete="name" value={form.name} onChange={set('name')} placeholder={t('Jane Appleseed')} />
        )}
        {field(
          'email',
          'Email',
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={set('email')}
            placeholder={t('you@example.com')}
          />
        )}
        {field(
          'password',
          'Password',
          <PasswordInput
            name="password"
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            placeholder={t('At least 6 characters')}
          />
        )}
        {field(
          'confirm',
          'Confirm password',
          <PasswordInput
            name="confirm"
            autoComplete="new-password"
            value={form.confirm}
            onChange={set('confirm')}
            placeholder={t('Repeat your password')}
          />
        )}
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        <button type="submit" className="btn btn--dark btn--block btn--tall" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? t('Creating account…') : t('Create Account')}
        </button>
      </form>
      <p className="auth__switch">
        {t('Already have an account?')}{' '}
        <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="link-inline">
          {t('Sign in')}
        </Link>
      </p>
    </AuthLayout>
  );
}
