import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar, Empty, ErrorBox, Icon, Loading, PageHead, StatusPill, fmtDateTime } from '../components/ui';

function SessionForm({ request, onDone }) {
  const [form, setForm] = useState({ date: '', time: '17:00', durationMinutes: 60, mode: 'online', title: '', location: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  const minDate = today.toISOString().slice(0, 10);
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await api('/sessions', { method: 'POST', body: { requestId: request._id, ...form, title: form.title.trim(), durationMinutes: Number(form.durationMinutes) } });
      onDone(form.mode === 'online'
        ? 'Session scheduled. The Join button is on the Sessions page.'
        : 'Session scheduled. See the Sessions page.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className="inline-form" onSubmit={submit}>
      <ErrorBox error={error} />
      <div className="grid-2">
        <div><label style={{ marginTop: 0 }}>Date</label><input type="date" required min={minDate} value={form.date} onChange={set('date')} /></div>
        <div><label style={{ marginTop: 0 }}>Time</label><input type="time" required value={form.time} onChange={set('time')} /></div>
        <div><label>Duration (minutes)</label><input type="number" min="15" max="480" value={form.durationMinutes} onChange={set('durationMinutes')} /></div>
        <div><label>Mode</label>
          <select value={form.mode} onChange={set('mode')}>
            <option value="online">Online</option><option value="offline">Offline</option>
          </select></div>
      </div>
      {form.mode === 'online' ? (
        <p className="person-meta" style={{ marginTop: 12 }}>
          A video room link is created for this session — both of you join from the Sessions page.
        </p>
      ) : (
        <>
          <label>Meeting place</label>
          <input maxLength={120} value={form.location} onChange={set('location')}
            placeholder="e.g. Central library, ground floor" />
        </>
      )}
      <label>Title <span className="label-opt">optional</span></label>
      <input maxLength={100} value={form.title} onChange={set('title')} placeholder={`${request.offeredSkill} / ${request.requestedSkill} session`} />
      <div className="form-actions"><button className="btn btn-sm" disabled={busy}>{busy ? 'Scheduling…' : 'Schedule session'}</button></div>
    </form>
  );
}

function ReviewForm({ request, partner, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await api('/reviews', { method: 'POST', body: { requestId: request._id, rating: Number(rating), comment: comment.trim() } });
      onDone(`Thanks! You rated ${partner?.name || 'your partner'} ${rating}/5.`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className="inline-form" onSubmit={submit}>
      <ErrorBox error={error} />
      <label style={{ marginTop: 0 }}>Rating for {partner?.name || 'your partner'}</label>
      <div className="row" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((r) => (
          <button type="button" key={r} onClick={() => setRating(r)}
            className={`btn btn-sm ${rating >= r ? '' : 'btn-light'}`}
            aria-label={`${r} star${r > 1 ? 's' : ''}`} aria-pressed={rating === r} style={{ minWidth: 44 }}>
            ★ {r}
          </button>
        ))}
        <span className="mono" style={{ fontWeight: 700 }}>{rating}/5</span>
      </div>
      <label>Comment</label>
      <textarea rows={2} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)}
        placeholder="How was the learning experience?" />
      <div className="form-actions"><button className="btn btn-sm" disabled={busy}>{busy ? 'Submitting…' : 'Submit review'}</button></div>
    </form>
  );
}

export default function Requests() {
  const [data, setData] = useState(null);
  const [completedFor, setCompletedFor] = useState(new Set());
  const [reviewedFor, setReviewedFor] = useState(new Set());
  const [open, setOpen] = useState(null); // `${id}:session` | `${id}:review`
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = () => Promise.all([api('/requests'), api('/sessions'), api('/reviews/mine')])
    .then(([reqs, sessions, reviews]) => {
      setData(reqs);
      setCompletedFor(new Set(sessions.sessions.filter((x) => x.status === 'completed').map((x) => x.requestId)));
      setReviewedFor(new Set(reviews.given.map((x) => x.requestId)));
      setError('');
    })
    .catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const act = async (r, status) => {
    if (status === 'rejected' && !window.confirm('Reject this exchange request?')) return;
    if (status === 'cancelled' && !window.confirm('Cancel this exchange request?')) return;
    setError(''); setMsg(''); setBusyId(r._id);
    try {
      await api(`/requests/${r._id}/status`, { method: 'PATCH', body: { status } });
      setMsg(status === 'accepted' ? 'Swap accepted — schedule your first session below.' : `Request ${status}.`);
      load();
    } catch (err) { setError(err.message); } finally { setBusyId(null); }
  };
  const done = (m) => { setMsg(m); setOpen(null); load(); };

  const card = (r, kind) => {
    const partner = kind === 'sent' ? r.receiver : r.sender;
    const youTeach = kind === 'sent' ? r.offeredSkill : r.requestedSkill;
    const theyTeach = kind === 'sent' ? r.requestedSkill : r.offeredSkill;
    return (
      <article className="card" key={r._id}>
        <div className="spread">
          <div className="person-head">
            <Avatar user={partner} size={40} />
            <div>
              <div className="person-name" style={{ fontSize: 16.5 }}>{partner?.name || 'Former student'}</div>
              <div className="person-meta">{kind === 'sent' ? 'You sent this request' : 'Sent you this request'}{r.createdAt ? ` · ${fmtDateTime(r.createdAt)}` : ''}</div>
            </div>
          </div>
          <StatusPill status={r.status} />
        </div>

        <div className="swap-line">
          <div className="swap-side teach">
            <div className="swap-label">You teach</div>
            <span className="chip">{youTeach}</span>
          </div>
          <div className="swap-mid"><Icon name="swap" size={18} /></div>
          <div className="swap-side learn">
            <div className="swap-label">They teach</div>
            <span className="chip chip-learn">{theyTeach}</span>
          </div>
        </div>

        {r.message && <div className="quote">“{r.message}”</div>}

        {(kind === 'received' && r.status === 'pending') ||
         (kind === 'sent' && r.status === 'pending') ||
         r.status === 'accepted' ? (
          <div className="card-foot">
            {kind === 'received' && r.status === 'pending' && (
              <>
                <button className="btn btn-ok btn-sm" disabled={busyId === r._id} onClick={() => act(r, 'accepted')}>
                  <Icon name="check" size={14} /> Accept swap
                </button>
                <button className="btn btn-danger btn-sm" disabled={busyId === r._id} onClick={() => act(r, 'rejected')}>Reject</button>
              </>
            )}
            {kind === 'sent' && r.status === 'pending' && (
              <button className="btn btn-danger btn-sm" disabled={busyId === r._id} onClick={() => act(r, 'cancelled')}>Cancel request</button>
            )}
            {r.status === 'accepted' && (
              <>
                <Link className="btn btn-light btn-sm" to={`/messages?requestId=${r._id}`}>
                  <Icon name="message" size={14} /> Message {partner?.name?.split(' ')[0] || 'partner'}
                </Link>
                <button className="btn btn-sm" onClick={() => setOpen(open === `${r._id}:session` ? null : `${r._id}:session`)}>
                  <Icon name="calendar" size={14} /> Schedule session
                </button>
                {reviewedFor.has(r._id) ? (
                  <span className="person-meta"><Icon name="check" size={14} /> You reviewed this partner</span>
                ) : completedFor.has(r._id) ? (
                  <button className="btn btn-light btn-sm" onClick={() => setOpen(open === `${r._id}:review` ? null : `${r._id}:review`)}>
                    <Icon name="star" size={14} /> Review partner
                  </button>
                ) : (
                  <span className="person-meta">Complete a session to review your partner</span>
                )}
              </>
            )}
          </div>
        ) : null}

        {open === `${r._id}:session` && <SessionForm request={r} onDone={done} />}
        {open === `${r._id}:review` && <ReviewForm request={r} partner={partner} onDone={done} />}
      </article>
    );
  };

  if (!data && !error) return <Loading />;
  const pending = (data?.received || []).filter((r) => r.status === 'pending').length;

  return (
    <div>
      <PageHead
        eyebrow="Exchange requests"
        title="Proposals, in and out"
        sub={pending
          ? `${pending} request${pending > 1 ? 's are' : ' is'} waiting for your reply. Accepted swaps unlock session scheduling and reviews.`
          : 'Accepted swaps unlock messaging, session scheduling and reviews.'}
      />
      <ErrorBox error={error} />
      {msg && <div className="alert alert-ok sent-note"><Icon name="check" size={15} /> {msg}</div>}

      {data && (<>
      <div className="section-head" style={{ marginTop: 8 }}>
        <h2>Received</h2><span className="count">{data.received.length} total</span>
      </div>
      {data.received.length === 0 ? (
        <Empty title="No requests received yet">
          When a student proposes a swap with you, it lands here for accept or reject.
        </Empty>
      ) : (
        <div className="grid">{data.received.map((r) => card(r, 'received'))}</div>
      )}

      <div className="section-head">
        <h2>Sent</h2><span className="count">{data.sent.length} total</span>
      </div>
      {data.sent.length === 0 ? (
        <Empty title="No requests sent yet">
          Find a partner in <Link to="/explore">Explore</Link> or check your <Link to="/matches">mutual matches</Link>.
        </Empty>
      ) : (
        <div className="grid">{data.sent.map((r) => card(r, 'sent'))}</div>
      )}
      </>)}
    </div>
  );
}
