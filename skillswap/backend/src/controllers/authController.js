const bcrypt = require('bcryptjs');
const { getStore } = require('../config/db');
const { logActivity } = require('../config/sqlite');
const { newId, now, signToken, publicUser, selfUser, norm } = require('../utils/helpers');
const { isEmail } = require('../middleware/validate');

async function register(req, res) {
  const { name, email, password, college = '' } = req.body;
  if (!String(name).trim()) return res.status(400).json({ error: 'Name is required' });
  if (String(name).trim().length > 80) return res.status(400).json({ error: 'Name is too long (max 80 characters)' });
  if (!isEmail(String(email).trim())) return res.status(400).json({ error: 'Enter a valid email' });
  if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const store = getStore();
  const users = await store.users.all();
  if (users.some((u) => norm(u.email) === norm(email))) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }
  const user = await store.users.insert({
    _id: newId(), name: String(name).trim(), email: norm(email),
    passwordHash: await bcrypt.hash(String(password), 10),
    role: 'student', college: String(college).trim(), bio: '', interests: '', avatar: '',
    createdAt: now(), updatedAt: now(),
  });
  logActivity(user, 'REGISTER', user.email);
  res.status(201).json({ token: signToken(user), user: selfUser(user) });
}

async function login(req, res) {
  const { email, password } = req.body;
  const users = await getStore().users.all();
  const user = users.find((u) => norm(u.email) === norm(email));
  if (!user || !(await bcrypt.compare(String(password), user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  logActivity(user, 'LOGIN', user.email);
  res.json({ token: signToken(user), user: selfUser(user) });
}

async function me(req, res) {
  res.json({ user: selfUser(req.user) });
}

async function updateProfile(req, res) {
  const allowed = ['name', 'college', 'bio', 'interests'];
  const patch = {};
  for (const k of allowed) if (req.body[k] !== undefined) patch[k] = String(req.body[k]).trim();
  if (patch.name !== undefined && !patch.name) return res.status(400).json({ error: 'Name cannot be empty' });
  const limits = { name: 80, college: 120, bio: 500, interests: 200 };
  for (const [k, max] of Object.entries(limits)) {
    if (patch[k] !== undefined && patch[k].length > max) {
      return res.status(400).json({ error: `${k[0].toUpperCase() + k.slice(1)} is too long (max ${max} characters)` });
    }
  }
  if (Object.keys(patch).length === 0) return res.status(400).json({ error: 'Nothing to update' });
  const user = await getStore().users.update(req.user._id, patch);
  logActivity(user, 'PROFILE_UPDATE', Object.keys(patch).join(','));
  res.json({ user: selfUser(user) });
}

async function uploadAvatar(req, res) {
  if (!req.file) return res.status(400).json({ error: 'Choose an image file (PNG, JPG, GIF or WebP, up to 2 MB)' });
  const avatar = `/uploads/${req.file.filename}`;
  const user = await getStore().users.update(req.user._id, { avatar });
  logActivity(user, 'AVATAR_UPLOAD', avatar);
  res.json({ user: selfUser(user), avatar });
}

// Public profile of another student + their skills + average rating.
async function publicProfile(req, res) {
  const store = getStore();
  const user = await store.users.getById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const skills = (await store.skills.all()).filter((s) => s.userId === user._id);
  const reviews = (await store.reviews.all()).filter((r) => r.revieweeId === user._id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const avgRating = reviews.length
    ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10
    : null;
  res.json({ user: publicUser(user), skills, reviews, avgRating });
}

module.exports = { register, login, me, updateProfile, uploadAvatar, publicProfile };
