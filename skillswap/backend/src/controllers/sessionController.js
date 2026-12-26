const { getStore } = require('../config/db');
const { logActivity } = require('../config/sqlite');
const { newId, now, publicUser, notify, meetingLinkFor } = require('../utils/helpers');

async function decorate(sessions) {
  const store = getStore();
  const users = await store.users.all();
  const byId = Object.fromEntries(users.map((u) => [u._id, publicUser(u)]));
  const out = [];
  for (const s of sessions) {
    let session = s;
    // Backfill: online sessions created before meeting links existed get
    // their room link generated (and saved) the first time they are read.
    if (session.mode === 'online' && !session.meetingLink) {
      session = await store.sessions.update(session._id, { meetingLink: meetingLinkFor(session._id) }) || session;
    }
    out.push({
      ...session,
      meetingLink: session.meetingLink || '',
      location: session.location || '',
      participants: session.participantIds.map((id) => byId[id]).filter(Boolean),
    });
  }
  return out;
}

async function createSession(req, res) {
  const { requestId, title = '', date, time, durationMinutes = 60, mode = 'online', location = '' } = req.body;
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time || '');
  if (!dateMatch) return res.status(400).json({ error: 'Choose a valid date' });
  if (!timeMatch || Number(timeMatch[1]) > 23 || Number(timeMatch[2]) > 59) {
    return res.status(400).json({ error: 'Choose a valid time' });
  }
  const when = new Date(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]),
    Number(timeMatch[1]), Number(timeMatch[2]));
  if (when.getFullYear() !== Number(dateMatch[1]) || when.getMonth() !== Number(dateMatch[2]) - 1 ||
      when.getDate() !== Number(dateMatch[3])) {
    return res.status(400).json({ error: 'That date does not exist — pick a real calendar date' });
  }
  if (when.getTime() < Date.now() - 5 * 60 * 1000) {
    return res.status(400).json({ error: 'Sessions must be scheduled in the future' });
  }
  if (String(title).trim().length > 100) return res.status(400).json({ error: 'Title is too long (max 100 characters)' });
  if (!['online', 'offline'].includes(mode)) return res.status(400).json({ error: "mode must be 'online' or 'offline'" });
  if (String(location).trim().length > 120) return res.status(400).json({ error: 'Location is too long (max 120 characters)' });
  const duration = Number(durationMinutes);
  if (!Number.isFinite(duration) || duration < 15 || duration > 480) {
    return res.status(400).json({ error: 'durationMinutes must be between 15 and 480' });
  }
  const store = getStore();
  const request = await store.requests.getById(requestId);
  if (!request) return res.status(404).json({ error: 'Exchange request not found' });
  if (request.status !== 'accepted') return res.status(400).json({ error: 'Sessions can be scheduled only for accepted requests' });
  if (![request.senderId, request.receiverId].includes(req.user._id)) {
    return res.status(403).json({ error: 'Only the two exchange partners can schedule sessions' });
  }
  const duplicate = (await store.sessions.all()).some((x) =>
    x.requestId === requestId && x.date === date && x.time === time && x.status === 'upcoming');
  if (duplicate) return res.status(409).json({ error: 'A session is already scheduled for this exchange at that date and time' });
  const sessionId = newId();
  const session = await store.sessions.insert({
    _id: sessionId, requestId, participantIds: [request.senderId, request.receiverId],
    title: String(title).trim() || `${request.offeredSkill} / ${request.requestedSkill} session`,
    date, time, durationMinutes: duration, mode,
    // Online sessions meet in their own video room; offline sessions carry
    // the meeting place the partners agreed on.
    meetingLink: mode === 'online' ? meetingLinkFor(sessionId) : '',
    location: mode === 'offline' ? String(location).trim() : '',
    status: 'upcoming',
    createdBy: req.user._id, createdAt: now(), updatedAt: now(),
  });
  const otherId = request.senderId === req.user._id ? request.receiverId : request.senderId;
  await notify(otherId, 'session', `${req.user.name} scheduled a session on ${date} at ${time} (${mode})`);
  logActivity(req.user, 'SESSION_CREATE', `${date} ${time} ${mode}`);
  res.status(201).json({ session: (await decorate([session]))[0] });
}

async function listSessions(req, res) {
  const { status = '' } = req.query;
  let sessions = (await getStore().sessions.all())
    .filter((s) => s.participantIds.includes(req.user._id));
  if (status) sessions = sessions.filter((s) => s.status === status);
  sessions.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  res.json({ sessions: await decorate(sessions) });
}

async function updateSessionStatus(req, res) {
  const { status } = req.body;
  if (!['completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: "status must be 'completed' or 'cancelled'" });
  }
  const store = getStore();
  const session = await store.sessions.getById(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (!session.participantIds.includes(req.user._id)) {
    return res.status(403).json({ error: 'Only session participants can update it' });
  }
  if (session.status !== 'upcoming') {
    return res.status(400).json({ error: `This session is already ${session.status} and cannot be changed` });
  }
  const updated = await store.sessions.update(session._id, { status });
  const otherId = session.participantIds.find((id) => id !== req.user._id);
  if (otherId) await notify(otherId, 'session', `Session on ${session.date} marked ${status} by ${req.user.name}`);
  logActivity(req.user, 'SESSION_' + status.toUpperCase(), session._id);
  res.json({ session: (await decorate([updated]))[0] });
}

module.exports = { createSession, listSessions, updateSessionStatus };
