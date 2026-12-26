// In-app chat between the two students of an accepted exchange.
// A conversation is identified by its exchange request id; only the two
// partners can read or send messages (admins stay out of student chats).
const { getStore } = require('../config/db');
const { logActivity } = require('../config/sqlite');
const { newId, now, publicUser, notify } = require('../utils/helpers');

const MAX_TEXT = 1000;

function partnerOf(request, userId) {
  return request.senderId === userId ? request.receiverId : request.senderId;
}

async function loadConversation(req, res) {
  if (req.user.role === 'admin') {
    res.status(403).json({ error: 'Administrators do not take part in student conversations' });
    return null;
  }
  const request = await getStore().requests.getById(req.params.requestId);
  if (!request) {
    res.status(404).json({ error: 'Conversation not found' });
    return null;
  }
  if (![request.senderId, request.receiverId].includes(req.user._id)) {
    res.status(403).json({ error: 'Only the two exchange partners can open this conversation' });
    return null;
  }
  if (request.status !== 'accepted') {
    res.status(400).json({ error: 'Chat opens once the exchange request is accepted' });
    return null;
  }
  return request;
}

function conversationMeta(request, me, usersById, messages) {
  const partnerId = partnerOf(request, me);
  const mine = messages.filter((m) => m.requestId === request._id)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const last = mine[mine.length - 1] || null;
  return {
    requestId: request._id,
    partner: publicUser(usersById[partnerId]) || null,
    offeredSkill: request.offeredSkill,
    requestedSkill: request.requestedSkill,
    youTeach: request.senderId === me ? request.offeredSkill : request.requestedSkill,
    theyTeach: request.senderId === me ? request.requestedSkill : request.offeredSkill,
    lastMessage: last ? { text: last.text, senderId: last.senderId, createdAt: last.createdAt } : null,
    unread: mine.filter((m) => m.receiverId === me && !m.readAt).length,
    updatedAt: last ? last.createdAt : request.updatedAt || request.createdAt,
  };
}

// GET /messages/conversations — one entry per accepted exchange.
async function listConversations(req, res) {
  if (req.user.role === 'admin') {
    return res.status(403).json({ error: 'Administrators do not take part in student conversations' });
  }
  const store = getStore();
  const [requests, messages, users] = await Promise.all([
    store.requests.all(), store.messages.all(), store.users.all(),
  ]);
  const usersById = Object.fromEntries(users.map((u) => [u._id, u]));
  const conversations = requests
    .filter((r) => r.status === 'accepted' && [r.senderId, r.receiverId].includes(req.user._id))
    .map((r) => conversationMeta(r, req.user._id, usersById, messages))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  res.json({
    conversations,
    totalUnread: conversations.reduce((sum, c) => sum + c.unread, 0),
  });
}

// GET /messages/:requestId — full thread; opening it marks incoming read.
async function getMessages(req, res) {
  const request = await loadConversation(req, res);
  if (!request) return;
  const store = getStore();
  const messages = (await store.messages.all())
    .filter((m) => m.requestId === request._id)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const readAt = now();
  for (const m of messages) {
    if (m.receiverId === req.user._id && !m.readAt) {
      await store.messages.update(m._id, { readAt });
      m.readAt = readAt;
    }
  }
  const users = await store.users.all();
  const usersById = Object.fromEntries(users.map((u) => [u._id, u]));
  res.json({
    conversation: conversationMeta(request, req.user._id, usersById, messages),
    messages: messages.map((m) => ({ ...m, mine: m.senderId === req.user._id })),
  });
}

// POST /messages/:requestId { text }
async function sendMessage(req, res) {
  const request = await loadConversation(req, res);
  if (!request) return;
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Write a message first' });
  if (text.length > MAX_TEXT) {
    return res.status(400).json({ error: `Message is too long (max ${MAX_TEXT} characters)` });
  }
  const receiverId = partnerOf(request, req.user._id);
  const message = await getStore().messages.insert({
    _id: newId(), requestId: request._id,
    senderId: req.user._id, receiverId, text, readAt: null,
    createdAt: now(), updatedAt: now(),
  });
  const preview = text.length > 80 ? `${text.slice(0, 80)}…` : text;
  await notify(receiverId, 'message', `${req.user.name} sent you a message: “${preview}”`);
  logActivity(req.user, 'MESSAGE_SEND', `request ${request._id}`);
  res.status(201).json({ message: { ...message, mine: true } });
}

module.exports = { listConversations, getMessages, sendMessage };
