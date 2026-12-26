import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, authStore } from '../api';
import { Avatar, Empty, ErrorBox, Icon, Loading, PageHead, StatusPill, fmtDate, fmtTime, isPastSession } from '../components/ui';

export default function Sessions() {
  const [sessions, setSessions] = useState([]);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const me = authStore.user?._id;

  // NOTE: load must not return the fetch promise into useEffect — React treats
  // an effect's return value as its cleanup function and crashes
  // ("destroy is not a function", blank page) when it is a Promise.
  const load = () => {
    setLoading(true);
    api(`/sessions${filter ? `?status=${filter}` : ''}`)
      .then((d) => setSessions(Array.isArray(d?.sessions) ? d.sessions : []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [filter]); // eslint-disable-line

  const act = async (s, status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel the session '${s.title}'?`)) return;
    setBusyId(s._id); setError('');
    try { await api(`/sessions/${s._id}/status`, { method: 'PATCH', body: { status } }); load(); }
    catch (err) { setError(err.message); } finally { setBusyId(null); }
  };

  const copyLink = async (s) => {
    try {
      await navigator.clipboard.writeText(s.meetingLink);
      setCopiedId(s._id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.prompt('Copy the session link:', s.meetingLink);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Learning sessions"
        title="Meet, teach, learn"
        sub="Online sessions meet in their own video room — press Join session when it is time. Message your partner here if plans change."
        action={(
          <div className="tabs" role="tablist" aria-label="Session status filter">
            {['', 'upcoming', 'completed', 'cancelled'].map((s) => (
              <button key={s || 'all'} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>
                {s ? s[0].toUpperCase() + s.slice(1) : 'All'}
              </button>
            ))}
          </div>
        )}
      />
      <ErrorBox error={error} />

      {loading ? (
        <Loading />
      ) : sessions.length === 0 ? (
        <Empty title={filter ? `No ${filter} sessions` : 'No sessions yet'}>
          Accept a swap in <Link to="/requests">Requests</Link>, then schedule your first session.
        </Empty>
      ) : (
        <div className="grid">
          {sessions.map((s) => (
            <article className="card" key={s._id}>
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <div className="skill-title" style={{ fontSize: 18.5 }}>{s.title}</div>
                <StatusPill status={s.status} />
              </div>
              <div className="meta-line">
                <span><Icon name="calendar" size={14} /> {fmtDate(s.date)}</span>
                <span><Icon name="clock" size={14} /> {fmtTime(s.time)} · {s.durationMinutes} min</span>
                <span><Icon name="pin" size={14} /> {s.mode === 'online' ? 'Online video session' : (s.location ? `Meet at ${s.location}` : 'Offline — agree a place in Messages')}</span>
              </div>
              <div className="card-foot" style={{ justifyContent: 'space-between' }}>
                <div className="row" style={{ gap: 8 }}>
                  {(s.participants || []).map((p) => <Avatar key={p._id || p.name} user={p} size={30} />)}
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                    With {(s.participants || []).filter((p) => p._id !== me).map((p) => p.name).join(' & ') || 'your partner'}
                  </span>
                </div>
              </div>
              {s.status === 'upcoming' && (
                <>
                  <div className="row" style={{ marginTop: 14 }}>
                    {s.mode === 'online' && s.meetingLink && (
                      <>
                        <a className="btn" href={s.meetingLink} target="_blank" rel="noreferrer">
                          <Icon name="video" size={16} /> Join session
                        </a>
                        <button className="btn btn-light btn-sm" onClick={() => copyLink(s)}>
                          <Icon name="copy" size={14} /> {copiedId === s._id ? 'Link copied' : 'Copy link'}
                        </button>
                      </>
                    )}
                    <Link className="btn btn-light btn-sm" to={`/messages?requestId=${s.requestId}`}>
                      <Icon name="message" size={14} /> Message partner
                    </Link>
                  </div>
                  <div className="row" style={{ marginTop: 10 }}>
                    {isPastSession(s) && <span className="person-meta">Session time has passed.</span>}
                    <button className="btn btn-ok btn-sm" disabled={busyId === s._id} onClick={() => act(s, 'completed')}>
                      <Icon name="check" size={14} /> Mark completed
                    </button>
                    <button className="btn btn-danger btn-sm" disabled={busyId === s._id} onClick={() => act(s, 'cancelled')}>Cancel session</button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
