import { useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, ErrorBox, Icon, Loading, PageHead, fmtDateTime } from '../components/ui';

const ICONS = { request: 'swap', session: 'calendar', review: 'star', message: 'message', info: 'bell' };

export default function Notifications() {
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api('/notifications')
    .then((d) => {
      setList(d.notifications); setError('');
      window.dispatchEvent(new CustomEvent('skillswap-unread', { detail: d.unread }));
    })
    .catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const markAll = async () => {
    setBusy(true);
    try { await api('/notifications/read-all', { method: 'PATCH' }); await load(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const markOne = async (n) => {
    if (n.isRead) return;
    setList((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
    try {
      const d = await api(`/notifications/${n._id}/read`, { method: 'PATCH' });
      window.dispatchEvent(new CustomEvent('skillswap-unread', { detail: d.unread }));
    } catch { load(); }
  };

  const unread = (list || []).filter((n) => !n.isRead).length;

  return (
    <div>
      <PageHead
        eyebrow="Notifications"
        title="What happened"
        sub={unread ? `${unread} unread update${unread > 1 ? 's' : ''} about your swaps.` : 'You are all caught up.'}
        action={unread > 0 && (
          <button className="btn btn-light" disabled={busy} onClick={markAll}>
            <Icon name="check" size={15} /> Mark all as read
          </button>
        )}
      />
      <ErrorBox error={error} />

      {!list && !error ? (
        <Loading />
      ) : list && list.length === 0 ? (
        <Empty title="No notifications yet">
          New requests, accepted swaps, sessions and reviews will show up here.
        </Empty>
      ) : (
        <div className="notif-list">
          {list.map((n) => (
            <div className={`notif${n.isRead ? '' : ' unread'}`} key={n._id}
              onClick={() => markOne(n)} title={n.isRead ? undefined : 'Click to mark as read'}
              style={n.isRead ? undefined : { cursor: 'pointer' }}>
              <div className="notif-icon"><Icon name={ICONS[n.type] || 'bell'} size={17} /></div>
              <div>
                <div className="notif-msg">{n.message}</div>
                <div className="notif-time">{fmtDateTime(n.createdAt)}{n.isRead ? '' : ' · unread'}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
