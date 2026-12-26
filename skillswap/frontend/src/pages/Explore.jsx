import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar, CATEGORIES, Empty, ErrorBox, Icon, Loading, PROFICIENCIES, PageHead } from '../components/ui';
import SendRequest from '../components/SendRequest';

const LEVEL = { Beginner: 1, Intermediate: 2, Advanced: 3, Expert: 4 };

export function LevelMeter({ proficiency }) {
  const n = LEVEL[proficiency] || 2;
  return (
    <span className="level-meter" title={proficiency}>
      {[1, 2, 3, 4].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
    </span>
  );
}

export default function Explore() {
  const [filters, setFilters] = useState({ q: '', category: '', proficiency: '' });
  const [results, setResults] = useState(null);
  const [myTeach, setMyTeach] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  useEffect(() => {
    api('/skills/mine')
      .then((d) => setMyTeach(d.skills.filter((x) => x.type === 'teach').map((x) => x.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const mine = ++seq.current;
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
    api(`/explore${qs ? `?${qs}` : ''}`)
      .then((d) => { if (seq.current === mine) { setResults(d.results); setError(''); } })
      .catch((e) => { if (seq.current === mine) setError(e.message); });
  }, [filters.q, filters.category, filters.proficiency]);

  return (
    <div>
      <PageHead
        eyebrow="Explore"
        title="Skills on offer"
        sub="Every listing below is a student willing to teach. Pick one and propose a swap — you offer a skill back."
      />
      <ErrorBox error={error} />

      <div className="filters">
        <div>
          <label>Search</label>
          <div className="search-wrap">
            <Icon name="search" size={16} />
            <input placeholder="Try “python”, “design”, “guitar”…" value={filters.q} onChange={set('q')} />
          </div>
        </div>
        <div>
          <label>Category</label>
          <select value={filters.category} onChange={set('category')}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label>Level</label>
          <select value={filters.proficiency} onChange={set('proficiency')}>
            <option value="">All levels</option>
            {PROFICIENCIES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
      </div>

      <div className="section-head" style={{ marginTop: 4 }}>
        <h2>{results ? `${results.length} listing${results.length === 1 ? '' : 's'}` : 'Listings'}</h2>
        <span className="count">Search ignores capitalisation</span>
      </div>

      {!results && !error ? (
        <Loading />
      ) : results && results.length === 0 ? (
        <Empty title="Nothing matches that search">
          Try a shorter word, or{' '}
          <button type="button" className="link-btn" onClick={() => setFilters({ q: '', category: '', proficiency: '' })}>
            clear all filters
          </button>.
        </Empty>
      ) : results && (
        <div className="grid">
          {results.map((s) => (
            <article className="card" key={s._id}>
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <div className="skill-title">{s.name}</div>
                <span className="chip chip-plain">{s.category}</span>
              </div>
              <div className="meta-line">
                <span>{s.proficiency}<LevelMeter proficiency={s.proficiency} /></span>
              </div>
              {s.description && <p className="card-desc">{s.description}</p>}
              <div className="card-foot" style={{ justifyContent: 'space-between' }}>
                <div className="person-head">
                  <Avatar user={s.owner} size={34} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.2 }}>{s.owner.name}</div>
                    <div className="person-meta">{s.owner.college || 'Student'}</div>
                  </div>
                </div>
                <button className={`btn btn-sm ${openId === s._id ? 'btn-light' : ''}`}
                  onClick={() => setOpenId(openId === s._id ? null : s._id)}>
                  {openId === s._id ? 'Close' : 'Propose swap'}
                </button>
              </div>
              {openId === s._id && (
                myTeach.length
                  ? <SendRequest receiver={s.owner} defaultOffered={myTeach[0]} defaultRequested={s.name} />
                  : <div className="alert alert-error" style={{ marginBottom: 0 }}>
                      Add a skill you can teach in <Link to="/my-skills">My Skills</Link> first — a swap needs something offered back.
                    </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
