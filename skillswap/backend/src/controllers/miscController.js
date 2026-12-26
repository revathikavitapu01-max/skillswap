// Notifications + admin dashboard + CSV activity report (Node streams).
const { Transform } = require('stream');
const { getStore } = require('../config/db');
const { logActivity, listActivity, allActivity, activityCount } = require('../config/sqlite');
const { publicUser, selfUser } = require('../utils/helpers');

async function listNotifications(req, res) {
  const list = (await getStore().notifications.all())
    .map((n, i) => ({ ...n, _seq: i }))
    .filter((n) => n.userId === req.user._id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b._seq - a._seq)
    .map(({ _seq, ...n }) => n);
  res.json({ notifications: list, unread: list.filter((n) => !n.isRead).length });
}

async function markAllRead(req, res) {
  const store = getStore();
  const mine = (await store.notifications.all()).filter((n) => n.userId === req.user._id && !n.isRead);
  for (const n of mine) await store.notifications.update(n._id, { isRead: true });
  res.json({ ok: true, marked: mine.length });
}

async function markOneRead(req, res) {
  const store = getStore();
  const note = await store.notifications.getById(req.params.id);
  if (!note || note.userId !== req.user._id) return res.status(404).json({ error: 'Notification not found' });
  if (!note.isRead) await store.notifications.update(note._id, { isRead: true });
  const unread = (await store.notifications.all()).filter((n) => n.userId === req.user._id && !n.isRead).length;
  res.json({ ok: true, unread });
}

async function adminStats(req, res) {
  const store = getStore();
  const [users, skills, requests, sessions, reviews] = await Promise.all([
    store.users.all(), store.skills.all(), store.requests.all(), store.sessions.all(), store.reviews.all(),
  ]);
  res.json({
    stats: {
      users: users.length,
      students: users.filter((u) => u.role === 'student').length,
      skills: skills.length,
      requests: requests.length,
      pendingRequests: requests.filter((r) => r.status === 'pending').length,
      acceptedRequests: requests.filter((r) => r.status === 'accepted').length,
      sessions: sessions.length,
      reviews: reviews.length,
      activityLogs: activityCount(),
    },
    storeMode: store.mode,
  });
}

async function adminUsers(req, res) {
  const users = (await getStore().users.all()).map(selfUser)
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1));
  res.json({ users });
}

async function adminSkills(req, res) {
  const store = getStore();
  const [skills, users] = await Promise.all([store.skills.all(), store.users.all()]);
  const byId = Object.fromEntries(users.map((u) => [u._id, selfUser(u)]));
  res.json({
    skills: skills.map((s) => ({ ...s, owner: byId[s.userId] || null }))
      .sort((a, b) => (a.owner?.name || '').localeCompare(b.owner?.name || '') || a.name.localeCompare(b.name)),
  });
}

// Admin removes a user and everything tied to them. Admins cannot be removed.
async function adminDeleteUser(req, res) {
  if (req.params.id === req.user._id) return res.status(400).json({ error: 'You cannot delete your own admin account' });
  const store = getStore();
  const target = await store.users.getById(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin') return res.status(400).json({ error: 'Administrator accounts cannot be removed here' });
  // Cascade so no orphaned requests/sessions/reviews point at a deleted user.
  for (const s of (await store.skills.all()).filter((x) => x.userId === target._id)) {
    await store.skills.remove(s._id);
  }
  for (const r of (await store.requests.all()).filter((x) => x.senderId === target._id || x.receiverId === target._id)) {
    await store.requests.remove(r._id);
  }
  for (const x of (await store.sessions.all()).filter((x) => x.participantIds.includes(target._id))) {
    await store.sessions.remove(x._id);
  }
  for (const x of (await store.reviews.all()).filter((x) => x.reviewerId === target._id || x.revieweeId === target._id)) {
    await store.reviews.remove(x._id);
  }
  for (const x of (await store.notifications.all()).filter((x) => x.userId === target._id)) {
    await store.notifications.remove(x._id);
  }
  for (const x of (await store.messages.all()).filter((x) => x.senderId === target._id || x.receiverId === target._id)) {
    await store.messages.remove(x._id);
  }
  await store.users.remove(target._id);
  logActivity(req.user, 'ADMIN_DELETE_USER', target.email);
  res.json({ ok: true });
}

async function adminActivity(req, res) {
  res.json({ activity: listActivity(100) });
}

// CSV report generated with a Transform stream (case study: file handling
// and streams — rows are converted and piped without building one huge string).
async function activityCsv(req, res) {
  logActivity(req.user, 'ADMIN_CSV_EXPORT', 'activity report download');
  const rows = allActivity();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="skillswap-activity.csv"');
  const esc = (v) => {
    let text = String(v ?? '');
    if (/^[=+\-@]/.test(text)) text = `'${text}`; // stop spreadsheet formula injection
    return `"${text.replace(/"/g, '""')}"`;
  };
  const toCsv = new Transform({
    objectMode: true,
    transform(row, _enc, cb) {
      cb(null, [row.id, row.user_email, row.action, row.details, row.created_at].map(esc).join(',') + '\n');
    },
  });
  res.write('id,user_email,action,details,created_at\n');
  const { Readable } = require('stream');
  Readable.from(rows).pipe(toCsv).pipe(res);
}

module.exports = {
  listNotifications, markAllRead, markOneRead,
  adminStats, adminUsers, adminSkills, adminDeleteUser, adminActivity, activityCsv,
};
