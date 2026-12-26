const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getStore } = require('../config/db');
const { jwtSecret } = require('../config/env');

const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function signToken(user) {
  return jwt.sign(
    { sub: user._id, email: user.email, role: user.role },
    jwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// Never leak the password hash to clients. Other students also do not
// get to see someone's email address — only the account owner (selfUser)
// and the admin user list include it.
function publicUser(u) {
  if (!u) return null;
  const { passwordHash, email, ...rest } = u;
  return rest;
}

function selfUser(u) {
  if (!u) return null;
  const { passwordHash, ...rest } = u;
  return rest;
}

async function notify(userId, type, message) {
  const store = getStore();
  await store.notifications.insert({
    _id: newId(), userId, type, message, isRead: false,
    createdAt: now(), updatedAt: now(),
  });
}

const norm = (s) => String(s || '').trim().toLowerCase();

// Every online session gets its own free video room. The room name is
// derived from the session id, so it is unique per session and the same
// link can be regenerated for older sessions that were created before
// meeting links existed.
function meetingLinkFor(sessionId) {
  const room = `skillswap-${String(sessionId).replace(/[^a-zA-Z0-9]/g, '')}`;
  return `https://meet.jit.si/${room}`;
}

module.exports = { newId, now, signToken, publicUser, selfUser, notify, norm, meetingLinkFor };
