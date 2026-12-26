import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, authStore } from '../api';
import { ErrorBox, Icon } from '../components/ui';
import AuthBrand from '../components/AuthBrand';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', college: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const d = await api('/auth/register', { method: 'POST', body: { ...form, name: form.name.trim(), email: form.email.trim().toLowerCase(), college: form.college.trim() } });
      authStore.save(d.token, d.user);
      navigate('/my-skills');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth-shell">
      <AuthBrand />
      <main className="auth-main">
        <form className="auth-form" onSubmit={submit}>
          <div className="eyebrow">Join the exchange</div>
          <h1>Create your account</h1>
          <p className="muted" style={{ margin: '0 0 8px' }}>
            Two minutes to set up. Then list what you can teach and what you want to learn.
          </p>
          <ErrorBox error={error} />
          <label>Full name</label>
          <input required maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} placeholder="Your name" />
          <label>Email</label>
          <input type="email" required autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@college.edu" />
          <label>College <span className="label-opt">optional</span></label>
          <input maxLength={120} value={form.college} onChange={set('college')} placeholder="Your college" />
          <label>Password <span className="label-opt">min 6 characters</span></label>
          <input type="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="••••••••" />
          <div className="form-actions">
            <button className="btn btn-block" disabled={busy}>
              {busy ? 'Creating account…' : <>Create account <Icon name="arrow" size={16} /></>}
            </button>
          </div>
          <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
        </form>
      </main>
    </div>
  );
}
