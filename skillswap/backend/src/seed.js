// Seeds demo accounts + skills so the app can be shown immediately.
// Runs automatically on server start when the user collection is empty,
// and can also be run manually:  npm run seed
const bcrypt = require('bcryptjs');
const { getStore } = require('./config/db');
const { newId, now, meetingLinkFor } = require('./utils/helpers');

const DEMO = [
  { name: 'Admin', email: 'admin@skillswap.demo', password: 'admin123', role: 'admin', college: 'SkillSwap', bio: 'Platform administrator', skills: [] },
  { name: 'Ananya Reddy', email: 'ananya@skillswap.demo', password: 'student123', role: 'student', college: 'Aurora University', bio: 'CSE student who loves Python and wants to design better UIs.',
    skills: [['teach', 'Python', 'Programming', 'Advanced', 'Python basics to OOP, projects and DSA practice'],
             ['teach', 'Java', 'Programming', 'Intermediate', 'Core Java and OOP concepts'],
             ['learn', 'UI/UX Design', 'Design', 'Beginner', 'Want to learn Figma and design principles']] },
  { name: 'Rohan Sharma', email: 'rohan@skillswap.demo', password: 'student123', role: 'student', college: 'Aurora University', bio: 'Designer learning to code.',
    skills: [['teach', 'UI/UX Design', 'Design', 'Advanced', 'Figma, wireframing and prototyping'],
             ['teach', 'Photography', 'Creative', 'Intermediate', 'Portrait and street photography basics'],
             ['learn', 'Python', 'Programming', 'Beginner', 'Want Python for automation and data work']] },
  { name: 'Priya Nair', email: 'priya@skillswap.demo', password: 'student123', role: 'student', college: 'City Engineering College', bio: 'Web developer and video editor.',
    skills: [['teach', 'React.js', 'Programming', 'Advanced', 'Components, hooks and building real projects'],
             ['teach', 'Video Editing', 'Creative', 'Intermediate', 'Premiere Pro editing and reels'],
             ['learn', 'Photography', 'Creative', 'Beginner', 'Want to shoot better videos'],
             ['learn', 'Guitar', 'Music', 'Beginner', 'Want to learn acoustic guitar on weekends']] },
  { name: 'Kiran Kumar', email: 'kiran@skillswap.demo', password: 'student123', role: 'student', college: 'City Engineering College', bio: 'Music and languages enthusiast.',
    skills: [['teach', 'Guitar', 'Music', 'Intermediate', 'Acoustic guitar for beginners'],
             ['teach', 'Public Speaking', 'Communication', 'Advanced', 'Stage confidence and presentations'],
             ['learn', 'React.js', 'Programming', 'Beginner', 'Want to build my own portfolio site']] },
];

// Creates the demo accounts on first start and self-heals them on later
// starts: a demo account that was deleted, had its password changed, or is
// missing a seeded skill (e.g. data created by an older version) is restored
// so the documented logins and mutual matches always work. Real user
// accounts are never touched.
async function ensureDemoAccounts() {
  const store = getStore();
  let changed = false;
  const byEmail = {};
  for (const d of DEMO) {
    let user = (await store.users.all()).find((u) => u.email === d.email);
    if (!user) {
      user = await store.users.insert({
        _id: newId(), name: d.name, email: d.email,
        passwordHash: await bcrypt.hash(d.password, 10),
        role: d.role, college: d.college, bio: d.bio, interests: '', avatar: '',
        createdAt: now(), updatedAt: now(),
      });
      changed = true;
    } else {
      const patch = {};
      if (!(await bcrypt.compare(d.password, user.passwordHash))) {
        patch.passwordHash = await bcrypt.hash(d.password, 10);
      }
      if (user.role !== d.role) patch.role = d.role;
      if (Object.keys(patch).length) {
        user = await store.users.update(user._id, patch);
        changed = true;
      }
    }
    byEmail[d.email] = user;
    const mine = (await store.skills.all()).filter((x) => x.userId === user._id);
    for (const [type, name, category, proficiency, description] of d.skills) {
      if (!mine.some((x) => x.type === type && x.name.toLowerCase() === name.toLowerCase())) {
        await store.skills.insert({
          _id: newId(), userId: user._id, name, category, type, proficiency, description,
          createdAt: now(), updatedAt: now(),
        });
        changed = true;
      }
    }
  }
  if (await ensureSampleExchange(store, byEmail)) changed = true;
  if (changed) console.log('[seed] Demo accounts ready (see README for credentials)');
  return changed;
}

// One ready-made accepted exchange (Ananya ⇄ Rohan) with a short sample
// conversation and an upcoming online session, so chat and the Join button
// can be shown immediately. Created once, tagged with seedTag; restarts
// never duplicate it, and a real exchange the students made themselves is
// left completely alone.
async function ensureSampleExchange(store, byEmail) {
  const ananya = byEmail['ananya@skillswap.demo'];
  const rohan = byEmail['rohan@skillswap.demo'];
  if (!ananya || !rohan) return false;
  const requests = await store.requests.all();
  const pair = requests.filter((r) =>
    (r.senderId === ananya._id && r.receiverId === rohan._id) ||
    (r.senderId === rohan._id && r.receiverId === ananya._id));
  if (pair.some((r) => r.seedTag === 'sample-exchange')) return false;
  if (pair.some((r) => ['pending', 'accepted'].includes(r.status))) return false;

  const at = (minutesAgo) => new Date(Date.now() - minutesAgo * 60000).toISOString();
  const request = await store.requests.insert({
    _id: newId(), senderId: ananya._id, receiverId: rohan._id,
    offeredSkill: 'Python', requestedSkill: 'UI/UX Design',
    message: 'Hi Rohan! I can teach you Python if you teach me UI/UX design.',
    status: 'accepted', seedTag: 'sample-exchange',
    createdAt: at(60 * 26), updatedAt: at(60 * 25),
  });

  const thread = [
    [ananya, rohan, 'Hi Rohan! Thanks for accepting. Shall we start with Python basics or Figma first?', 180, true],
    [rohan, ananya, 'Hi Ananya! Let us start with Python — I want to automate a few things for my design work.', 165, true],
    [ananya, rohan, 'Perfect. I will bring a small practice project. Does tomorrow 5 PM work for our first session?', 150, true],
    [rohan, ananya, 'Tomorrow 5 PM works. I have scheduled it — use the Join button on the Sessions page when it is time.', 20, false],
  ];
  for (const [from, to, text, minutesAgo, read] of thread) {
    await store.messages.insert({
      _id: newId(), requestId: request._id,
      senderId: from._id, receiverId: to._id, text,
      readAt: read ? at(minutesAgo - 5) : null,
      createdAt: at(minutesAgo), updatedAt: at(minutesAgo),
    });
  }
  await store.notifications.insert({
    _id: newId(), userId: ananya._id, type: 'message',
    message: 'Rohan Sharma sent you a message: “Tomorrow 5 PM works. I have scheduled it…”',
    isRead: false, createdAt: at(20), updatedAt: at(20),
  });

  const tomorrow = new Date(Date.now() + 864e5);
  const date = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const sessionId = newId();
  await store.sessions.insert({
    _id: sessionId, requestId: request._id,
    participantIds: [ananya._id, rohan._id],
    title: 'Python / UI/UX Design session',
    date, time: '17:00', durationMinutes: 60, mode: 'online',
    meetingLink: meetingLinkFor(sessionId), location: '',
    status: 'upcoming', createdBy: rohan._id,
    createdAt: at(20), updatedAt: at(20),
  });
  return true;
}

// Production admin: set ADMIN_EMAIL + ADMIN_PASSWORD in the hosting
// environment to create (or reset) your own admin account. This is the
// safe way to get an admin on the published site — the demo admin
// password is printed in the README, so demo seeding is OFF in
// production unless SEED_DEMO=true is set explicitly.
async function ensureEnvAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || !password) return false;
  const store = getStore();
  let user = (await store.users.all()).find((u) => u.email === email);
  if (!user) {
    await store.users.insert({
      _id: newId(), name: 'Admin', email,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'admin', college: 'SkillSwap', bio: 'Platform administrator',
      interests: '', avatar: '', createdAt: now(), updatedAt: now(),
    });
    console.log('[seed] Admin account created from ADMIN_EMAIL');
    return true;
  }
  const patch = {};
  if (user.role !== 'admin') patch.role = 'admin';
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    patch.passwordHash = await bcrypt.hash(password, 10);
  }
  if (Object.keys(patch).length) {
    await store.users.update(user._id, patch);
    console.log('[seed] Admin account updated from ADMIN_EMAIL/ADMIN_PASSWORD');
    return true;
  }
  return false;
}

async function seedIfEmpty() {
  const { isProduction } = require('./config/env');
  let changed = false;
  if (await ensureEnvAdmin()) changed = true;
  const seedDemo = process.env.SEED_DEMO === 'true'
    || (!isProduction && process.env.SEED_DEMO !== 'false');
  if (seedDemo) {
    if (await ensureDemoAccounts()) changed = true;
  } else if (isProduction) {
    console.log('[seed] Demo accounts not seeded in production '
      + '(set SEED_DEMO=true to enable, ADMIN_EMAIL/ADMIN_PASSWORD for your own admin)');
  }
  return changed;
}

if (require.main === module) {
  require('dotenv').config();
  const { initStore } = require('./config/db');
  initStore()
    .then(seedIfEmpty)
    .then((did) => { console.log(did ? 'Demo accounts seeded/restored.' : 'Demo accounts already present.'); process.exit(0); })
    .catch((err) => { console.error(err); process.exit(1); });
}

module.exports = { seedIfEmpty, ensureDemoAccounts };
