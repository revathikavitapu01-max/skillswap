import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, authStore } from '../api';
import { Avatar, Empty, ErrorBox, Icon, Loading, PageHead, StatusPill, fmtDate, fmtTime, isPastSession } from '../components/ui';

export default function Dashboard() {
  const user = authStore.user;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api('/skills/mine'), api('/matches'), api('/requests'), api('/sessions'), api('/reviews/mine'),
    ]).then(([skills, matches, requests, sessions, reviews]) => {
      setData({ skills: skills.skills, matches: matches.matches, requests, sessions: sessions.sessions, reviews });
    }).catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const firstName = (user?.name || '').split(' ')[0];
  const pendingReceived = data.requests.received.filter((r) => r.status === 'pending');
  const upcoming = data.sessions.filter((s) => s.status === 'upcoming');
  const teach = data.skills.filter((s) => s.type === 'teach');
  const learn = data.skills.filter((s) => s.type === 'learn');

  return (
    <div>
      <PageHead
        eyebrow="Dashboard"
        title={`${firstName}'s exchange desk`}
        sub="Who can teach you, who wants to learn from you, and what needs your attention today."
        action={<Link className="btn" to="/explore"><Icon name="search" size={15} /> Find a skill</Link>}
      />

      <div className="stat-strip">
        <div className="stat"><b>{teach.length}</b><span>Skills you teach</span></div>
        <div className="stat"><b>{learn.length}</b><span>Want to learn</span></div>
        <div className={`stat${data.matches.length ? ' hot' : ''}`}><b>{data.matches.length}</b><span>Mutual matches</span></div>
        <div className={`stat${pendingReceived.length ? ' hot' : ''}`}><b>{pendingReceived.length}</b><span>Requests waiting</span></div>
        <div className="stat"><b>{upcoming.length}</b><span>Upcoming sessions</span></div>
        <div className="stat"><b>{data.reviews.avgRating ?? '—'}{data.reviews.avgRating != null && <small className="stat-unit">/5</small>}</b><span>Average rating</span></div>
      </div>

      {pendingReceived.length > 0 && (
        <div className="alert alert-ok sent-note" style={{ marginTop: 0 }}>
          <Icon name="inbox" size={16} />
          {pendingReceived.length} exchange request{pendingReceived.length > 1 ? 's are' : ' is'} waiting for your reply.
          <Link to="/requests">Review now →</Link>
        </div>
      )}

      <div className="grid-2">
        <section>
          <div className="section-head" style={{ marginTop: 6 }}>
            <h2>Top mutual matches</h2>
            <Link to="/matches">View all →</Link>
          </div>
          {data.matches.length === 0 ? (
            <Empty title="No mutual matches yet">
              Add both teach and learn skills in <Link to="/my-skills">My Skills</Link> — matching needs both sides.
            </Empty>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {data.matches.slice(0, 3).map((m) => (
                <div className="card" key={m.user._id}>
                  <div className="person-head">
                    <Avatar user={m.user} size={42} />
                    <div>
                      <div className="person-name">{m.user.name}</div>
                      <div className="person-meta">{m.user.college || 'Student'}</div>
                    </div>
                  </div>
                  <div className="swap-line">
                    <div className="swap-side learn">
                      <div className="swap-label">They teach you</div>
                      {m.theyCanTeachYou.map((s) => <span className="chip chip-learn" key={s}>{s}</span>)}
                    </div>
                    <div className="swap-mid"><Icon name="swap" size={18} /></div>
                    <div className="swap-side teach">
                      <div className="swap-label">You teach them</div>
                      {m.youCanTeachThem.map((s) => <span className="chip" key={s}>{s}</span>)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="section-head" style={{ marginTop: 6 }}>
            <h2>Upcoming sessions</h2>
            <Link to="/sessions">View all →</Link>
          </div>
          {upcoming.length === 0 ? (
            <Empty title="Nothing scheduled">
              Accept an exchange request, then schedule your first session from <Link to="/requests">Requests</Link>.
            </Empty>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {upcoming.slice(0, 3).map((s) => (
                <div className="card" key={s._id}>
                  <div className="spread">
                    <b style={{ fontFamily: 'var(--display)', fontSize: 17 }}>{s.title}</b>
                    <StatusPill status={s.status} />
                  </div>
                  <div className="meta-line">
                    <span><Icon name="calendar" size={14} /> {fmtDate(s.date)}</span>
                    <span><Icon name="clock" size={14} /> {fmtTime(s.time)} · {s.durationMinutes} min</span>
                    <span><Icon name="pin" size={14} /> {s.mode === 'online' ? 'Online' : 'Offline'}</span>
                  </div>
                  <div className="person-meta" style={{ marginTop: 8 }}>
                    With {s.participants.filter((p) => p._id !== user?._id).map((p) => p.name).join(' & ') || 'your partner'}
                    {isPastSession(s) && ' · this session time has passed — mark it completed or cancelled'}
                  </div>
                  <div className="row" style={{ marginTop: 12 }}>
                    {s.mode === 'online' && s.meetingLink && (
                      <a className="btn btn-sm" href={s.meetingLink} target="_blank" rel="noreferrer">
                        <Icon name="video" size={14} /> Join session
                      </a>
                    )}
                    <Link className="btn btn-light btn-sm" to={`/messages?requestId=${s.requestId}`}>
                      <Icon name="message" size={14} /> Message partner
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
