import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, authStore } from '../api';
import { ErrorBox, Icon } from '../components/ui';
import AuthBrand from '../components/AuthBrand';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (authStore.token && authStore.user) {
      navigate(authStore.user.role === 'admin' ? '/admin' : '/', { replace: true });
    }
  }, []); // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const d = await api('/auth/login', { method: 'POST', body: { email: form.email.trim().toLowerCase(), password: form.password } });
      authStore.save(d.token, d.user);
      navigate(d.user.role === 'admin' ? '/admin' : '/');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth-shell">
      <AuthBrand />
      <main className="auth-main">
        <form className="auth-form" onSubmit={submit}>
          <div className="eyebrow">Welcome back</div>
          <h1>Log in to SkillSwap</h1>
          <p className="muted" style={{ margin: '0 0 8px' }}>Your matches, requests and sessions are waiting.</p>
          <ErrorBox error={error} />
          <label>Email</label>
          <input type="email" required autoComplete="email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@college.edu" />
          <label>Password</label>
          <input type="password" required autoComplete="current-password" value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
          <div className="form-actions">
            <button className="btn btn-block" disabled={busy}>
              {busy ? 'Logging in…' : <>Log in <Icon name="arrow" size={16} /></>}
            </button>
          </div>
          <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>

        </form>
      </main>
    </div>
  );
}
