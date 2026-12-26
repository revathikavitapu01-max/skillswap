import { useEffect, useState } from 'react';
import { api } from '../api';
import { CATEGORIES, Empty, ErrorBox, Icon, Loading, PROFICIENCIES, PageHead } from '../components/ui';
import { LevelMeter } from './Explore';

const empty = { name: '', category: 'Programming', type: 'teach', proficiency: 'Intermediate', description: '' };

export default function MySkills() {
  const [skills, setSkills] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const load = () => api('/skills/mine').then((d) => { setSkills(d.skills); setError(''); }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setMsg(''); setBusy(true);
    const body = { ...form, name: form.name.trim(), description: form.description.trim() };
    try {
      if (editing) await api(`/skills/${editing}`, { method: 'PUT', body });
      else await api('/skills', { method: 'POST', body });
      setMsg(editing ? 'Skill updated.' : `Added '${body.name}' to your ${body.type} list.`);
      setForm(empty); setEditing(null); load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const edit = (s) => {
    setEditing(s._id);
    setForm({ name: s.name, category: s.category, type: s.type, proficiency: s.proficiency, description: s.description || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const remove = async (s) => {
    if (!window.confirm(`Delete skill '${s.name}'?`)) return;
    try { await api(`/skills/${s._id}`, { method: 'DELETE' }); setMsg(`Deleted '${s.name}'.`); load(); } catch (err) { setError(err.message); }
  };

  const section = (type, title, hint) => {
    const list = (skills || []).filter((s) => s.type === type);
    return (
      <section>
        <div className="section-head">
          <h2>{title}</h2>
          <span className="count">{list.length} listed</span>
        </div>
        {list.length === 0 ? (
          <Empty title="Nothing here yet">{hint}</Empty>
        ) : (
          <div className="grid">
            {list.map((s) => (
              <article className="card" key={s._id}>
                <div className="spread" style={{ alignItems: 'flex-start' }}>
                  <div className="skill-title">{s.name}</div>
                  <span className={`chip ${type === 'learn' ? 'chip-learn' : ''}`}>{type === 'teach' ? 'You teach' : 'You learn'}</span>
                </div>
                <div className="meta-line">
                  <span>{s.category}</span>
                  <span>{s.proficiency}<LevelMeter proficiency={s.proficiency} /></span>
                </div>
                {s.description && <p className="card-desc">{s.description}</p>}
                <div className="card-foot">
                  <button className="btn btn-light btn-sm" onClick={() => edit(s)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(s)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div>
      <PageHead
        eyebrow="My skills"
        title="Your side of the swap"
        sub="Matching reads both lists: what you can teach finds you learners, what you want to learn finds you teachers."
      />
      <ErrorBox error={error} />
      {msg && <div className="alert alert-ok sent-note"><Icon name="check" size={15} /> {msg}</div>}

      <form className="panel" onSubmit={submit}>
        <div className="spread">
          <h2>{editing ? 'Edit skill' : 'Add a skill'}</h2>
          <div className="tabs" role="tablist" aria-label="Skill type">
            <button type="button" className={form.type === 'teach' ? 'on' : ''}
              onClick={() => setForm({ ...form, type: 'teach' })}>I can teach</button>
            <button type="button" className={form.type === 'learn' ? 'on' : ''}
              onClick={() => setForm({ ...form, type: 'learn' })}>I want to learn</button>
          </div>
        </div>
        <div className="grid-2" style={{ marginTop: 6 }}>
          <div>
            <label>Skill name</label>
            <input required maxLength={60} value={form.name} onChange={set('name')} placeholder="e.g. Python" />
          </div>
          <div>
            <label>Category</label>
            <select value={form.category} onChange={set('category')}>
              {[...new Set([form.category, ...CATEGORIES])].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label>Proficiency</label>
            <select value={form.proficiency} onChange={set('proficiency')}>
              {PROFICIENCIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label>Description <span className="label-opt">optional</span></label>
            <input maxLength={300} value={form.description} onChange={set('description')}
              placeholder={form.type === 'teach' ? 'What can you teach?' : 'What do you want to learn?'} />
          </div>
        </div>
        <div className="form-actions">
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : <>Add skill <Icon name="arrow" size={15} /></>}</button>
          {editing && (
            <button type="button" className="btn btn-light"
              onClick={() => { setEditing(null); setForm(empty); }}>Cancel</button>
          )}
        </div>
      </form>

      {!skills && !error ? <Loading /> : (<>
      {section('teach', 'Skills I can teach', 'Add a skill above with “I can teach” selected — learners will find you in Explore.')}
      {section('learn', 'Skills I want to learn', 'Add a skill above with “I want to learn” selected — teachers become your mutual matches.')}
      </>)}
    </div>
  );
}
