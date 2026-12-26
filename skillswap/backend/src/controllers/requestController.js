const { getStore } = require('../config/db');
const { logActivity } = require('../config/sqlite');
const { newId, now, publicUser, notify } = require('../utils/helpers');

async function decorate(requests) {
  const users = await getStore().users.all();
  const byId = Object.fromEntries(users.map((u) => [u._id, publicUser(u)]));
  return requests.map((r) => ({ ...r, sender: byId[r.senderId] || null, receiver: byId[r.receiverId] || null }));
}

async function createRequest(req, res) {
  const { receiverId, offeredSkill, requestedSkill, message = '' } = req.body;
  if (req.user.role === 'admin') return res.status(403).json({ error: 'Administrators do not take part in exchanges' });
  if (receiverId === req.user._id) return res.status(400).json({ error: 'You cannot send a request to yourself' });
  if (String(offeredSkill).trim().length > 60 || String(requestedSkill).trim().length > 60) {
    return res.status(400).json({ error: 'Skill names are too long (max 60 characters)' });
  }
  if (String(message).trim().length > 500) return res.status(400).json({ error: 'Message is too long (max 500 characters)' });
  const store = getStore();
  const receiver = await store.users.getById(receiverId);
  if (!receiver) return res.status(404).json({ error: 'Receiver not found' });
  if (receiver.role === 'admin') return res.status(400).json({ error: 'You cannot send an exchange request to an administrator' });
  const existing = (await store.requests.all()).find((r) =>
    ((r.senderId === req.user._id && r.receiverId === receiverId) ||
     (r.senderId === receiverId && r.receiverId === req.user._id)) &&
    ['pending', 'accepted'].includes(r.status));
  if (existing) {
    return res.status(409).json({
      error: existing.status === 'accepted'
        ? 'You already have an accepted exchange with this student'
        : 'There is already a pending request between you and this student',
    });
  }

  const request = await store.requests.insert({
    _id: newId(), senderId: req.user._id, receiverId,
    offeredSkill: String(offeredSkill).trim(), requestedSkill: String(requestedSkill).trim(),
    message: String(message).trim(), status: 'pending', createdAt: now(), updatedAt: now(),
  });
  await notify(receiverId, 'request',
    `${req.user.name} wants to learn ${request.requestedSkill} and can teach you ${request.offeredSkill}`);
  logActivity(req.user, 'REQUEST_SEND', `to ${receiver.email}: ${request.offeredSkill} <-> ${request.requestedSkill}`);
  res.status(201).json({ request: (await decorate([request]))[0] });
}

async function listRequests(req, res) {
  const all = await getStore().requests.all();
  const byNewest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
  const sent = all.filter((r) => r.senderId === req.user._id).sort(byNewest);
  const received = all.filter((r) => r.receiverId === req.user._id).sort(byNewest);
  res.json({ sent: await decorate(sent), received: await decorate(received) });
}

// Receiver accepts/rejects; sender cancels. Ownership enforced here.
async function updateRequestStatus(req, res) {
  const { status } = req.body;
  if (!['accepted', 'rejected', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: "status must be 'accepted', 'rejected' or 'cancelled'" });
  }
  const store = getStore();
  const request = await store.requests.getById(req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.status !== 'pending') return res.status(400).json({ error: `Request is already ${request.status}` });
  if (status === 'cancelled' && request.senderId !== req.user._id) {
    return res.status(403).json({ error: 'Only the sender can cancel a request' });
  }
  if (status !== 'cancelled' && request.receiverId !== req.user._id) {
    return res.status(403).json({ error: 'Only the receiver can accept or reject a request' });
  }
  const updated = await store.requests.update(request._id, { status });
  const otherId = status === 'cancelled' ? request.receiverId : request.senderId;
  await notify(otherId, 'request', `${req.user.name} ${status} the exchange request (${request.offeredSkill} <-> ${request.requestedSkill})`);
  logActivity(req.user, 'REQUEST_' + status.toUpperCase(), request._id);
  res.json({ request: (await decorate([updated]))[0] });
}

module.exports = { createRequest, listRequests, updateRequestStatus };
