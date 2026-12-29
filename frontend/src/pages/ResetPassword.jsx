import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

const LINK_EXPIRED = 'This link is no longer valid. Please ask for a new one.';

export default function ResetPassword() {
  const { t } = useI18n();
  useTitle('New password');
  const { resetPassword } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const token = params.get('token') ?? '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(email && token ? '' : LINK_EXPIRED);
  const [loading, setLoading] = useState(false);
  const expired = formError === LINK_EXPIRED;

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const er = {};
    if (form.password.length < 6) er.password = t('Use at least 6 characters.');
    if (form.confirm !== form.password) er.confirm = t('Passwords don’t match.');
    setErrors(er);
    if (Object.keys(er).length) return;
    setLoading(true);
    try {
      await resetPassword({ email, token, password: form.password });
      showToast(t('Your password has been changed.'));
      navigate('/account', { replace: true });
    } catch (err) {
      setFormError(err.message);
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

  if (expired) {
    return (
      <AuthLayout title={t('This link has expired.')} subtitle={t(LINK_EXPIRED)}>
        <div className="auth__sent">
          <Link to={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ''}`} className="btn btn--dark btn--block btn--tall">
            {t('Send a new link')}
          </Link>
        </div>
        <p className="auth__switch">
          <Link to="/login" className="link-inline">
            {t('Back to sign in')}
          </Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('Choose a new password.')} subtitle={t('For the account {email}.', { email })}>
      <form className="auth__fields" onSubmit={submit} noValidate>
        <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
        {field(
          'password',
          'New password',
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
            {t(formError)}
          </p>
        ) : null}
        <button type="submit" className="btn btn--dark btn--block btn--tall" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? t('Saving…') : t('Save new password')}
        </button>
      </form>
    </AuthLayout>
  );
}
