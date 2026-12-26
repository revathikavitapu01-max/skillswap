import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, downloadCsv } from '../api';
import { Avatar, Empty, ErrorBox, Icon, Loading, PageHead, fmtDateTime } from '../components/ui';

const SECTIONS = {
  overview: { title: 'Platform overview', sub: 'Users, listings and platform activity — everything an administrator needs to keep the exchange healthy.' },
  users: { title: 'Users', sub: 'Every registered account. Removing a student also removes their listings, requests, sessions and reviews.' },
  listings: { title: 'Skill listings', sub: 'All teach and learn listings on the platform. Remove anything inappropriate.' },
  activity: { title: 'Activity log', sub: 'Recent platform activity, newest first. Download the full report as a CSV file.' },
};

export default function Admin() {
  const [params] = useSearchParams();
  const section = SECTIONS[params.get('section')] ? params.get('section') : 'overview';
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [skills, setSkills] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [csvBusy, setCsvBusy] = useState(false);

  const load = () => {
    Promise.all([api('/admin/stats'), api('/admin/users'), api('/admin/skills'), api('/admin/activity')])
      .then(([s, u, sk, a]) => {
        setStats(s); setUsers(u.users); setSkills(sk.skills); setActivity(a.activity); setError('');
      })
      .catch((e) => setError(e.message));
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const deleteUser = async (u) => {
    if (!window.confirm(`Remove ${u.name} (${u.email})? Their listings, requests, sessions and reviews will also be removed.`)) return;
    setBusyId(u._id); setError(''); setMsg('');
    try { await api(`/admin/users/${u._id}`, { method: 'DELETE' }); setMsg(`Removed ${u.name} (${u.email}).`); load(); }
    catch (err) { setError(err.message); } finally { setBusyId(null); }
  };
  const deleteSkill = async (s) => {
    if (!window.confirm(`Remove skill listing '${s.name}' by ${s.owner?.name || 'a student'}?`)) return;
    setBusyId(s._id); setError(''); setMsg('');
    try { await api(`/skills/${s._id}`, { method: 'DELETE' }); setMsg(`Removed listing '${s.name}'.`); load(); }
    catch (err) { setError(err.message); } finally { setBusyId(null); }
  };
  const csv = async () => {
    setCsvBusy(true); setError('');
    try { await downloadCsv(); setMsg('Activity report downloaded.'); load(); }
    catch (err) { setError(err.message); } finally { setCsvBusy(false); }
  };

  if (error && !stats) return <ErrorBox error={error} />;
  if (!stats) return <Loading />;
  const st = stats.stats;
  const head = SECTIONS[section];

  const usersTable = (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Student</th><th>Email</th><th>College</th><th>Role</th><th aria-label="Actions" /></tr></thead>
        <tbody>
          {users.length === 0 ? (
            <tr><td colSpan={5}>No users yet.</td></tr>
          ) : users.map((u) => (
            <tr key={u._id}>
              <td>
                <div className="person-head">
                  <Avatar user={u} size={32} />
                  <b>{u.name}</b>
                </div>
              </td>
              <td className="mono td-clip" title={u.email}>{u.email}</td>
              <td>{u.college || '—'}</td>
              <td><span className={`role-tag${u.role === 'admin' ? ' admin' : ''}`}>{u.role}</span></td>
              <td style={{ textAlign: 'right' }}>
                {u.role !== 'admin' && (
                  <button className="btn btn-danger btn-sm" disabled={busyId === u._id} onClick={() => deleteUser(u)}>
                    {busyId === u._id ? 'Removing…' : 'Remove'}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const listingsTable = (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Skill</th><th>Type</th><th>Category</th><th>Level</th><th>Owner</th><th aria-label="Actions" /></tr></thead>
        <tbody>
          {skills.length === 0 ? (
            <tr><td colSpan={6}>No skill listings yet.</td></tr>
          ) : skills.map((s) => (
            <tr key={s._id}>
              <td><b>{s.name}</b></td>
              <td><span className={`chip ${s.type === 'learn' ? 'chip-learn' : ''}`}>{s.type}</span></td>
              <td>{s.category}</td>
              <td>{s.proficiency}</td>
              <td>{s.owner?.name || '—'}</td>
              <td style={{ textAlign: 'right' }}>
                <button className="btn btn-danger btn-sm" disabled={busyId === s._id} onClick={() => deleteSkill(s)}>
                  {busyId === s._id ? 'Removing…' : 'Remove'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const activityTable = (rows) => (
    <div className="table-wrap">
      <table>
        <thead><tr><th>#</th><th>User</th><th>Action</th><th>Details</th><th>Time</th></tr></thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={5}>No activity recorded yet.</td></tr>
          ) : rows.map((a) => (
            <tr key={a.id}>
              <td className="mono">{a.id}</td>
              <td className="mono td-clip" title={a.user_email || ''}>{a.user_email || '—'}</td>
              <td><span className="action-tag">{a.action}</span></td>
              <td className="td-clip" title={a.details}>{a.details}</td>
              <td className="mono">{fmtDateTime(a.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div>
      <PageHead eyebrow="Admin console" title={head.title} sub={head.sub} />
      <ErrorBox error={error} />
      {msg && <div className="alert alert-ok sent-note"><Icon name="check" size={15} /> {msg}</div>}

      {section === 'overview' && (
        <>
          <div className="stat-strip">
            <div className="stat"><b>{st.users}</b><span>Users</span></div>
            <div className="stat"><b>{st.skills}</b><span>Skill listings</span></div>
            <div className="stat"><b>{st.requests}</b><span>Requests</span></div>
            <div className={`stat${st.pendingRequests ? ' hot' : ''}`}><b>{st.pendingRequests}</b><span>Pending requests</span></div>
            <div className="stat"><b>{st.acceptedRequests}</b><span>Accepted swaps</span></div>
            <div className="stat"><b>{st.sessions}</b><span>Sessions</span></div>
            <div className="stat"><b>{st.reviews}</b><span>Reviews</span></div>
          </div>

          <div className="section-head" style={{ marginTop: 8 }}>
            <h2>Recent activity</h2>
            <Link to="/admin?section=activity">View full log →</Link>
          </div>
          {activity.length === 0
            ? <Empty title="No activity yet">Logins, listings, requests and admin actions will appear here.</Empty>
            : activityTable(activity.slice(0, 10))}
        </>
      )}

      {section === 'users' && (
        <>
          <div className="section-head" style={{ marginTop: 8 }}>
            <h2>Registered accounts</h2><span className="count">{users.length} total · {st.students} students</span>
          </div>
          {usersTable}
        </>
      )}

      {section === 'listings' && (
        <>
          <div className="section-head" style={{ marginTop: 8 }}>
            <h2>All listings</h2><span className="count">{skills.length} live</span>
          </div>
          {listingsTable}
        </>
      )}

      {section === 'activity' && (
        <>
          <div className="section-head" style={{ marginTop: 8 }}>
            <h2>Recent activity</h2>
            <button className="btn btn-ink btn-sm" disabled={csvBusy} onClick={csv}>
              <Icon name="download" size={14} /> {csvBusy ? 'Preparing…' : 'Download CSV report'}
            </button>
          </div>
          {activityTable(activity.slice(0, 100))}
          <p className="muted" style={{ fontSize: 13.5 }}>
            Showing the latest {Math.min(activity.length, 100)} entries. The CSV report contains the full log.
          </p>
        </>
      )}
    </div>
  );
}
