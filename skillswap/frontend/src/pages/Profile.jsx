import { useEffect, useState } from 'react';
import { api, authStore } from '../api';
import { Avatar, ErrorBox, Icon, PageHead } from '../components/ui';

export default function Profile() {
  const [user, setUser] = useState(authStore.user);
  const [form, setForm] = useState({
    name: user?.name || '', college: user?.college || '', bio: user?.bio || '', interests: user?.interests || '',
  });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Refresh from the server so the page never shows stale saved data.
  useEffect(() => {
    api('/auth/me').then((d) => {
      setUser(d.user); authStore.saveUser(d.user);
      setForm({
        name: d.user.name || '', college: d.user.college || '',
        bio: d.user.bio || '', interests: d.user.interests || '',
      });
    }).catch(() => {});
  }, []);

  const save = async (e) => {
    e.preventDefault(); setError(''); setMsg(''); setBusy(true);
    try {
      const body = { name: form.name.trim(), college: form.college.trim(), bio: form.bio.trim(), interests: form.interests.trim() };
      const d = await api('/profile', { method: 'PUT', body });
      setUser(d.user); authStore.saveUser(d.user); setMsg('Profile updated.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const uploadAvatar = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setError(''); setMsg('');
    if (!/^image\/(png|jpe?g|gif|webp)$/.test(file.type)) {
      setError('Choose an image file (PNG, JPG, GIF or WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('That image is larger than 2 MB — choose a smaller one.');
      return;
    }
    const fd = new FormData();
    fd.append('avatar', file);
    setUploading(true);
    try {
      const d = await api('/profile/avatar', { method: 'POST', formData: fd });
      setUser(d.user); authStore.saveUser(d.user); setMsg('Profile picture updated.');
    } catch (err) { setError(err.message); } finally { setUploading(false); }
  };

  return (
    <div>
      <PageHead
        eyebrow="Profile"
        title="How partners see you"
        sub="A clear profile makes students more likely to accept your swap requests."
      />
      <ErrorBox error={error} />
      {msg && <div className="alert alert-ok sent-note"><Icon name="check" size={15} /> {msg}</div>}

      <div className="profile-grid">
        <section className="panel profile-card">
          <Avatar user={user} size={96} />
          <div className="person-name" style={{ fontSize: 22, marginTop: 14 }}>{user?.name}</div>
          <div className="person-meta">{user?.email}</div>
          <div style={{ marginTop: 12 }}>
            <span className={`role-tag${user?.role === 'admin' ? ' admin' : ''}`}>{user?.role}</span>
            {user?.college && <span className="chip chip-plain" style={{ marginLeft: 8 }}>{user.college}</span>}
          </div>
          {user?.bio && <p className="card-desc">{user.bio}</p>}
          <div style={{ marginTop: 18 }}>
            <label className="file-label">
              <Icon name="user" size={15} /> {uploading ? 'Uploading…' : 'Change profile picture'}
              <input type="file" accept="image/*" onChange={uploadAvatar} />
            </label>
            <div className="person-meta" style={{ marginTop: 8 }}>PNG, JPG, GIF or WebP, up to 2 MB.</div>
          </div>
        </section>

        <form className="panel" onSubmit={save}>
          <h2>Edit details</h2>
          <label>Name</label>
          <input value={form.name} onChange={set('name')} required maxLength={80} />
          <label>College</label>
          <input value={form.college} onChange={set('college')} maxLength={120} placeholder="Your college" />
          <label>Bio</label>
          <textarea rows={3} maxLength={500} value={form.bio} onChange={set('bio')}
            placeholder="Tell other students about yourself — what you enjoy teaching, how you like to learn." />
          <label>Interests</label>
          <input maxLength={200} value={form.interests} onChange={set('interests')} placeholder="e.g. coding, design, music" />
          <div className="form-actions">
            <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
