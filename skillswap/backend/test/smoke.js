// Automated smoke test: boots the API on a test port with a throwaway
// data directory and exercises the full user journey end to end.
// Run: npm test   (from backend/)
process.env.PORT = '5055';
process.env.JWT_SECRET = 'smoke-test-secret';
delete process.env.MONGODB_URI;

const fs = require('fs');
const path = require('path');
// Isolate test data from real demo data by running in a temp copy of data dir.
// (The JSON store resolves data/ relative to backend/, so we back it up.)
const dataDir = path.join(__dirname, '..', 'data');
const backupDir = path.join(__dirname, '..', 'data-backup-smoke');
if (fs.existsSync(dataDir)) fs.renameSync(dataDir, backupDir);

const BASE = 'http://localhost:5055/api';
let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  PASS ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
}
async function call(method, url, { token, body } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { /* csv etc */ }
  return { status: res.status, json, text };
}

async function main() {
  const { initStore } = require('../src/config/db');
  const { seedIfEmpty } = require('../src/seed');
  const app = require('../src/app');
  await initStore();
  await seedIfEmpty();
  const server = app.listen(5055);
  try {
    console.log('SkillSwap smoke test');
    let r = await call('GET', '/health');
    check('health', r.status === 200 && r.json.ok, JSON.stringify(r.json));
    check('health reports version + features (stale-backend detection)',
      typeof r.json.version === 'string'
      && Array.isArray(r.json.features)
      && r.json.features.includes('messages')
      && r.json.features.includes('join-links'), JSON.stringify(r.json));

    // Register two students
    r = await call('POST', '/auth/register', { body: { name: 'Test A', email: 'a@test.demo', password: 'secret1' } });
    check('register A', r.status === 201 && r.json.token);
    const tokenA = r.json.token, idA = r.json.user._id;
    r = await call('POST', '/auth/register', { body: { name: 'Test B', email: 'b@test.demo', password: 'secret1' } });
    check('register B', r.status === 201 && r.json.token);
    const tokenB = r.json.token, idB = r.json.user._id;
    r = await call('POST', '/auth/register', { body: { name: 'Dup', email: 'a@test.demo', password: 'secret1' } });
    check('duplicate email rejected', r.status === 409);
    r = await call('POST', '/auth/login', { body: { email: 'a@test.demo', password: 'wrong-pass' } });
    check('wrong password rejected', r.status === 401);
    r = await call('POST', '/auth/login', { body: { email: 'ananya@skillswap.demo', password: 'student123' } });
    check('demo account login', r.status === 200 && r.json.token);

    // Skills: A teaches Python wants Design; B teaches Design wants Python
    r = await call('POST', '/skills', { token: tokenA, body: { name: 'Python', category: 'Programming', type: 'teach', proficiency: 'Advanced' } });
    check('A adds teach skill', r.status === 201);
    await call('POST', '/skills', { token: tokenA, body: { name: 'UI/UX Design', category: 'Design', type: 'learn' } });
    await call('POST', '/skills', { token: tokenB, body: { name: 'UI/UX Design', category: 'Design', type: 'teach', proficiency: 'Expert' } });
    await call('POST', '/skills', { token: tokenB, body: { name: 'python', category: 'Programming', type: 'learn' } });
    r = await call('GET', '/skills/mine', { token: tokenA });
    check('my skills', r.status === 200 && r.json.skills.length === 2);

    // Search (case-insensitive) + filters
    r = await call('GET', '/explore?q=PYTHON', { token: tokenB });
    check('search case-insensitive', r.status === 200 && r.json.results.some((s) => s.owner._id === idA));
    r = await call('GET', '/explore?category=Design&proficiency=Expert', { token: tokenA });
    check('search filters', r.status === 200 && r.json.results.length >= 1 && r.json.results.every((s) => s.proficiency === 'Expert'));

    // Mutual match
    r = await call('GET', '/matches', { token: tokenA });
    check('mutual match found', r.status === 200 && r.json.matches.some((m) => m.user._id === idB));

    // Exchange request flow
    r = await call('POST', '/requests', { token: tokenA, body: { receiverId: idB, offeredSkill: 'Python', requestedSkill: 'UI/UX Design', message: 'Swap?' } });
    check('send request', r.status === 201 && r.json.request.status === 'pending');
    const reqId = r.json.request._id;
    r = await call('PATCH', `/requests/${reqId}/status`, { token: tokenA, body: { status: 'accepted' } });
    check('sender cannot accept own request', r.status === 403);
    r = await call('GET', '/notifications', { token: tokenB });
    check('receiver notified', r.status === 200 && r.json.unread >= 1);
    r = await call('PATCH', `/requests/${reqId}/status`, { token: tokenB, body: { status: 'accepted' } });
    check('receiver accepts', r.status === 200 && r.json.request.status === 'accepted');
    r = await call('GET', '/requests', { token: tokenA });
    check('list requests', r.status === 200 && r.json.sent.length === 1);

    // Chat between accepted partners
    r = await call('POST', `/messages/${reqId}`, { token: tokenA, body: { text: 'Hi! Ready for our first session?' } });
    check('send message to partner', r.status === 201 && r.json.message.mine === true, JSON.stringify(r.json));
    r = await call('GET', '/messages/conversations', { token: tokenB });
    check('conversation listed with unread', r.status === 200
      && r.json.conversations.some((c) => c.requestId === reqId && c.unread === 1 && c.partner._id === idA)
      && r.json.totalUnread >= 1, JSON.stringify(r.json));
    r = await call('GET', `/messages/${reqId}`, { token: tokenB });
    check('read thread', r.status === 200 && r.json.messages.length === 1 && r.json.messages[0].mine === false);
    r = await call('GET', '/messages/conversations', { token: tokenB });
    check('opening thread marks read', r.json.conversations.find((c) => c.requestId === reqId).unread === 0);
    r = await call('POST', `/messages/${reqId}`, { token: tokenB, body: { text: 'Yes! See you there.' } });
    check('partner replies', r.status === 201);
    r = await call('GET', '/notifications', { token: tokenA });
    check('message notification created', r.json.notifications.some((n) => n.type === 'message'));
    r = await call('POST', `/messages/${reqId}`, { token: tokenA, body: { text: '   ' } });
    check('blank message blocked', r.status === 400);
    r = await call('POST', `/messages/${reqId}`, { token: tokenA, body: { text: 'x'.repeat(1001) } });
    check('overlong message blocked', r.status === 400);

    // Session
    r = await call('POST', '/sessions', { token: tokenA, body: { requestId: reqId, date: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10), time: '17:00', durationMinutes: 60, mode: 'online' } });
    check('schedule session', r.status === 201 && r.json.session.status === 'upcoming');
    check('online session has join link', /^https:\/\/meet\.jit\.si\/skillswap-/.test(r.json.session.meetingLink || ''),
      JSON.stringify(r.json.session));
    const sessId = r.json.session._id;
    r = await call('PATCH', `/sessions/${sessId}/status`, { token: tokenB, body: { status: 'completed' } });
    check('complete session', r.status === 200 && r.json.session.status === 'completed');
    r = await call('GET', '/sessions?status=completed', { token: tokenA });
    check('list sessions filtered', r.status === 200 && r.json.sessions.length === 1);
    r = await call('POST', '/sessions', { token: tokenA, body: { requestId: reqId, date: new Date(Date.now() + 8 * 864e5).toISOString().slice(0, 10), time: '16:00', mode: 'offline', location: 'Central library' } });
    check('offline session keeps location, no join link', r.status === 201
      && r.json.session.location === 'Central library' && !r.json.session.meetingLink, JSON.stringify(r.json.session));
    { // older online sessions without a link get one backfilled on read
      const { getStore } = require('../src/config/db');
      await getStore().sessions.update(sessId, { meetingLink: '' });
      r = await call('GET', '/sessions', { token: tokenA });
      const backfilled = r.json.sessions.find((x) => x._id === sessId);
      check('join link backfilled for old session', /^https:\/\/meet\.jit\.si\/skillswap-/.test(backfilled.meetingLink || ''));
    }

    // Review
    r = await call('POST', '/reviews', { token: tokenA, body: { requestId: reqId, rating: 5, comment: 'Great teacher!' } });
    check('create review', r.status === 201);
    r = await call('POST', '/reviews', { token: tokenA, body: { requestId: reqId, rating: 4 } });
    check('duplicate review rejected', r.status === 409);
    r = await call('GET', '/reviews/mine', { token: tokenB });
    check('reviews received + avg', r.status === 200 && r.json.avgRating === 5);

    // Profile update
    r = await call('PUT', '/profile', { token: tokenA, body: { bio: 'Hello SkillSwap' } });
    check('update profile', r.status === 200 && r.json.user.bio === 'Hello SkillSwap');

    // Auth guard
    r = await call('GET', '/skills/mine');
    check('unauthenticated blocked', r.status === 401);

    // Admin
    r = await call('POST', '/auth/login', { body: { email: 'admin@skillswap.demo', password: 'admin123' } });
    const adminToken = r.json.token;
    check('admin login', r.status === 200 && r.json.user.role === 'admin');
    r = await call('GET', `/messages/${reqId}`, { token: adminToken });
    check('admin blocked from student chat', r.status === 403, JSON.stringify(r.json));
    r = await call('GET', '/messages/conversations', { token: adminToken });
    check('admin has no conversations', r.status === 403);
    r = await call('GET', '/admin/stats', { token: tokenA });
    check('student blocked from admin', r.status === 403);
    r = await call('GET', '/admin/stats', { token: adminToken });
    check('admin stats', r.status === 200 && r.json.stats.users >= 7 && r.json.stats.activityLogs > 0, JSON.stringify(r.json));
    r = await call('GET', '/admin/activity', { token: adminToken });
    check('admin activity log (SQLite)', r.status === 200 && r.json.activity.length > 0);
    r = await call('GET', '/admin/activity.csv', { token: adminToken });
    check('CSV report via streams', r.status === 200 && r.text.startsWith('id,user_email,action') && r.text.includes('LOGIN'));


    // Styled landing page + consistent error shape
    {
      const res = await fetch('http://localhost:5055/');
      const html = await res.text();
      check('landing page styled', res.status === 200 && html.includes('SkillSwap') && html.includes('exchange desk'));
    }
    r = await call('GET', '/no-such-route', { token: adminToken });
    check('error shape {error,message,status}', r.status === 404 && r.json.error && r.json.message === r.json.error && r.json.status === 404, JSON.stringify(r.json));

    // Demo mutual match: Ananya (Python) <-> Rohan (UI/UX)
    r = await call('POST', '/auth/login', { body: { email: 'ananya@skillswap.demo', password: 'student123' } });
    const ananyaToken = r.json.token;
    r = await call('GET', '/matches', { token: ananyaToken });
    check('demo match Ananya-Rohan', r.status === 200 && r.json.matches.some((m) => m.user.name === 'Rohan Sharma'), JSON.stringify(r.json.matches?.map((m) => m.user.name)));
    r = await call('GET', '/messages/conversations', { token: ananyaToken });
    const seededConvo = r.json.conversations.find((c) => c.partner && c.partner.name === 'Rohan Sharma');
    check('seeded conversation exists', !!seededConvo && seededConvo.unread >= 1, JSON.stringify(r.json.conversations));
    r = await call('GET', `/messages/${seededConvo.requestId}`, { token: ananyaToken });
    check('seeded sample messages', r.status === 200 && r.json.messages.length >= 4);
    r = await call('GET', '/sessions?status=upcoming', { token: ananyaToken });
    check('seeded upcoming session has join link', r.json.sessions.some((x) => /^https:\/\/meet\.jit\.si\//.test(x.meetingLink || '')),
      JSON.stringify(r.json.sessions));
    { // reseeding must not duplicate the sample conversation
      const { ensureDemoAccounts } = require('../src/seed');
      const before = (await call('GET', `/messages/${seededConvo.requestId}`, { token: ananyaToken })).json.messages.length;
      await ensureDemoAccounts();
      const after = (await call('GET', `/messages/${seededConvo.requestId}`, { token: ananyaToken })).json.messages.length;
      check('reseed does not duplicate messages', before === after, `${before} -> ${after}`);
    }

    // ---- QA audit regressions ----
    r = await call('POST', '/auth/login', { body: { email: 'priya@skillswap.demo', password: 'student123' } });
    const priyaToken = r.json.token;
    r = await call('GET', '/matches', { token: priyaToken });
    check('demo match Priya-Kiran', r.status === 200 && r.json.matches.some((m) => m.user.name === 'Kiran Kumar'),
      JSON.stringify(r.json.matches?.map((m) => m.user.name)));
    check('match payload hides email', r.json.matches.every((m) => !('email' in m.user)));
    r = await call('GET', '/explore', { token: priyaToken });
    check('explore hides emails + admin listings', r.json.results.every((x) => !('email' in x.owner) && x.owner.role !== 'admin'));
    r = await call('POST', '/requests', { token: priyaToken, body: { receiverId: adminToken && (await call('GET', '/admin/users', { token: adminToken })).json.users.find((u) => u.role === 'admin')._id, offeredSkill: 'React.js', requestedSkill: 'Mentoring' } });
    check('request to admin blocked', r.status === 400, JSON.stringify(r.json));
    // duplicate / reverse requests (A-B already accepted)
    r = await call('POST', '/requests', { token: tokenA, body: { receiverId: idB, offeredSkill: 'Python', requestedSkill: 'UI/UX Design' } });
    check('duplicate accepted exchange blocked', r.status === 409, JSON.stringify(r.json));
    // invalid sessions
    for (const [label, body] of [
      ['past session blocked', { date: '2020-01-01', time: '17:00' }],
      ['impossible date blocked', { date: '2027-02-31', time: '17:00' }],
      ['impossible time blocked', { date: '2027-03-01', time: '99:99' }],
    ]) {
      r = await call('POST', '/sessions', { token: tokenA, body: { requestId: reqId, ...body } });
      check(label, r.status === 400, JSON.stringify(r.json));
    }
    r = await call('PATCH', `/sessions/${sessId}/status`, { token: tokenA, body: { status: 'cancelled' } });
    check('completed session is terminal', r.status === 400, JSON.stringify(r.json));
    // skill rename guards
    r = await call('GET', '/skills/mine', { token: tokenA });
    const teachSkill = r.json.skills.find((x) => x.type === 'teach');
    r = await call('PUT', `/skills/${teachSkill._id}`, { token: tokenA, body: { name: '   ' } });
    check('skill rename to blank blocked', r.status === 400, JSON.stringify(r.json));
    r = await call('POST', '/skills', { token: tokenA, body: { name: 'Go', category: 'Nonsense', type: 'teach' } });
    check('bogus category blocked', r.status === 400, JSON.stringify(r.json));
    // mark one notification read
    r = await call('GET', '/notifications', { token: tokenA });
    if (r.json.notifications.length) {
      const nid = r.json.notifications[0]._id;
      r = await call('PATCH', `/notifications/${nid}/read`, { token: tokenA });
      check('mark one notification read', r.status === 200 && typeof r.json.unread === 'number');
    } else {
      check('mark one notification read', false, 'no notifications for A');
    }
    // review requires a completed session: fresh pair C-D accepted, no session
    r = await call('POST', '/auth/register', { body: { name: 'Test C', email: 'c@test.demo', password: 'secret1' } });
    const tokenC = r.json.token, idC = r.json.user._id;
    r = await call('POST', '/auth/register', { body: { name: 'Test D', email: 'd@test.demo', password: 'secret1' } });
    const tokenD = r.json.token, idD = r.json.user._id;
    r = await call('POST', '/requests', { token: tokenC, body: { receiverId: idD, offeredSkill: 'X', requestedSkill: 'Y' } });
    const reqCD = r.json.request._id;
    r = await call('POST', `/messages/${reqCD}`, { token: tokenC, body: { text: 'hello?' } });
    check('chat before accept blocked', r.status === 400, JSON.stringify(r.json));
    await call('PATCH', `/requests/${reqCD}/status`, { token: tokenD, body: { status: 'accepted' } });
    r = await call('GET', `/messages/${reqCD}`, { token: tokenA });
    check('non-participant blocked from chat', r.status === 403, JSON.stringify(r.json));
    r = await call('POST', '/reviews', { token: tokenC, body: { requestId: reqCD, rating: 5 } });
    check('review before completed session blocked', r.status === 400, JSON.stringify(r.json));
    r = await call('POST', '/reviews', { token: tokenC, body: { requestId: reqCD, rating: true } });
    check('boolean rating blocked', r.status === 400, JSON.stringify(r.json));
    // admin delete cascades (D removed -> C has no orphaned request)
    r = await call('DELETE', `/admin/users/${idD}`, { token: adminToken });
    check('admin deletes user with cascade', r.status === 200);
    r = await call('GET', '/requests', { token: tokenC });
    check('no orphaned requests after delete', r.json.sent.length === 0, JSON.stringify(r.json.sent));
    // demo self-heal: corrupt a demo password, ensure restores login
    {
      const { getStore } = require('../src/config/db');
      const { ensureDemoAccounts } = require('../src/seed');
      const store = getStore();
      const ananya = (await store.users.all()).find((u) => u.email === 'ananya@skillswap.demo');
      await store.users.update(ananya._id, { passwordHash: 'corrupted' });
      await ensureDemoAccounts();
      r = await call('POST', '/auth/login', { body: { email: 'ananya@skillswap.demo', password: 'student123' } });
      check('demo login self-heals', r.status === 200 && !!r.json.token);
    }

    // Admin removes a listing and a user
    r = await call('GET', '/admin/skills', { token: adminToken });
    const victimSkill = r.json.skills.find((s) => s.owner && s.owner.email === 'a@test.demo');
    r = await call('DELETE', `/skills/${victimSkill._id}`, { token: adminToken });
    check('admin removes listing', r.status === 200);
    r = await call('DELETE', `/admin/users/${idB}`, { token: adminToken });
    check('admin removes user', r.status === 200);
    r = await call('GET', '/admin/users', { token: adminToken });
    check('removed user gone', !r.json.users.some((u) => u._id === idB));


    console.log(`\n${passed} passed, ${failed} failed`);
    process.exitCode = failed ? 1 : 0;
  } finally {
    server.close();
    // Restore original data dir
    fs.rmSync(dataDir, { recursive: true, force: true });
    if (fs.existsSync(backupDir)) fs.renameSync(backupDir, dataDir);
  }
}

main().catch((err) => {
  console.error(err);
  const dataDir2 = path.join(__dirname, '..', 'data');
  fs.rmSync(dataDir2, { recursive: true, force: true });
  if (fs.existsSync(backupDir)) fs.renameSync(backupDir, dataDir2);
  process.exit(1);
});
