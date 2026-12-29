import { useEffect, useState } from 'react';
import { adminSignIn } from '../auth.js';
import { Field } from '../ui.jsx';
import Logo from '../../components/Logo.jsx';
import { useSettings } from '../../lib/settings.js';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { adminTheme } = useSettings();

  useEffect(() => {
    document.title = 'Sign in · Trisori Admin';
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminSignIn(email, password);
    } catch (err) {
      setError(err.message.replace(/\{(\w+)\}/g, (m, k) => err.vars?.[k] ?? m));
      setBusy(false);
    }
  };

  return (
    <div className="a-login">
      <form className="a-login__card" onSubmit={submit}>
        <Logo variant="full" tone={adminTheme === 'dark' ? 'light' : 'dark'} className="a-login__logo" />
        <h1 className="a-title">Admin</h1>
        <p className="a-sub">Sign in to manage the store.</p>
        <Field label="Email">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        {error ? (
          <p className="a-field__error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="a-btn a-btn--primary a-btn--block" disabled={busy || !email || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
