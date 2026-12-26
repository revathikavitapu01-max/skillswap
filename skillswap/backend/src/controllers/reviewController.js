const { getStore } = require('../config/db');
const { logActivity } = require('../config/sqlite');
const { newId, now, publicUser, notify } = require('../utils/helpers');

async function createReview(req, res) {
  const { requestId, rating, comment = '' } = req.body;
  const r = rating;
  if (typeof r !== 'number' || !Number.isInteger(r) || r < 1 || r > 5) {
    return res.status(400).json({ error: 'Rating must be a whole number from 1 to 5' });
  }
  if (String(comment).trim().length > 500) return res.status(400).json({ error: 'Comment is too long (max 500 characters)' });
  const store = getStore();
  const request = await store.requests.getById(requestId);
  if (!request) return res.status(404).json({ error: 'Exchange request not found' });
  if (request.status !== 'accepted') return res.status(400).json({ error: 'You can review only after an accepted exchange' });
  if (![request.senderId, request.receiverId].includes(req.user._id)) {
    return res.status(403).json({ error: 'Only the exchange partners can review each other' });
  }
  const revieweeId = request.senderId === req.user._id ? request.receiverId : request.senderId;
  const completed = (await store.sessions.all()).some(
    (x) => x.requestId === requestId && x.status === 'completed');
  if (!completed) {
    return res.status(400).json({ error: 'Complete a session with your partner before reviewing them' });
  }
  const already = (await store.reviews.all()).some(
    (x) => x.requestId === requestId && x.reviewerId === req.user._id);
  if (already) return res.status(409).json({ error: 'You already reviewed this exchange' });

  const review = await store.reviews.insert({
    _id: newId(), requestId, reviewerId: req.user._id, revieweeId,
    rating: r, comment: String(comment).trim(), createdAt: now(), updatedAt: now(),
  });
  await notify(revieweeId, 'review', `${req.user.name} rated you ${r}/5`);
  logActivity(req.user, 'REVIEW_CREATE', `${r}/5 for ${revieweeId}`);
  res.status(201).json({ review });
}

async function myReviews(req, res) {
  const store = getStore();
  const [reviews, users] = await Promise.all([store.reviews.all(), store.users.all()]);
  const byId = Object.fromEntries(users.map((u) => [u._id, publicUser(u)]));
  const decorate = (list) => list.map((x) => ({ ...x, reviewer: byId[x.reviewerId] || null, reviewee: byId[x.revieweeId] || null }));
  const byNewest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
  const received = reviews.filter((x) => x.revieweeId === req.user._id).sort(byNewest);
  const given = reviews.filter((x) => x.reviewerId === req.user._id).sort(byNewest);
  const avgRating = received.length
    ? Math.round((received.reduce((a, x) => a + x.rating, 0) / received.length) * 10) / 10
    : null;
  res.json({ received: decorate(received), given: decorate(given), avgRating });
}

module.exports = { createReview, myReviews };
