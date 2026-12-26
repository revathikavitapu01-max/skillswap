// Activity / audit log in SQLite using Node's built-in node:sqlite
// (Node >= 22.5; no native build needed). All queries are parameterized.
//
// Production note: on hosts like Render the disk is ephemeral, so the
// activity database resets on redeploy — that is acceptable for an audit
// log (main data lives in MongoDB). If the file cannot be opened at all
// we fall back to an in-memory database, then to a no-op logger: the
// activity log must never crash the app.
const fs = require('fs');
const os = require('os');
const path = require('path');

let db = null;
let insertStmt = null;
let listStmt = null;
let allStmt = null;
let countStmt = null;

function openDatabase() {
  const { DatabaseSync } = require('node:sqlite');
  const candidates = [];
  if (process.env.ACTIVITY_DB_PATH) candidates.push(process.env.ACTIVITY_DB_PATH);
  candidates.push(path.join(__dirname, '..', '..', 'data', 'activity.db'));
  candidates.push(path.join(os.tmpdir(), 'skillswap-activity.db'));
  candidates.push(':memory:');

  let lastErr = null;
  for (const candidate of candidates) {
    try {
      if (candidate !== ':memory:') {
        fs.mkdirSync(path.dirname(candidate), { recursive: true });
      }
      const handle = new DatabaseSync(candidate);
      if (candidate === ':memory:') {
        console.warn('[activity] using in-memory activity log (not persisted)');
      }
      return handle;
    } catch (err) {
      lastErr = err;
      console.warn(`[activity] could not open ${candidate}: ${err.message}`);
    }
  }
  throw lastErr || new Error('no activity database candidate worked');
}

try {
  db = openDatabase();
  db.exec(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      user_email TEXT,
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  insertStmt = db.prepare(
    'INSERT INTO activity_logs (user_id, user_email, action, details) VALUES (?, ?, ?, ?)'
  );
  listStmt = db.prepare(
    'SELECT id, user_id, user_email, action, details, created_at FROM activity_logs ORDER BY id DESC LIMIT ?'
  );
  allStmt = db.prepare(
    'SELECT id, user_id, user_email, action, details, created_at FROM activity_logs ORDER BY id ASC'
  );
  countStmt = db.prepare('SELECT COUNT(*) AS c FROM activity_logs');
} catch (err) {
  console.error('[activity] activity log disabled:', err.message);
  db = null;
}

function logActivity(user, action, details = '') {
  if (!insertStmt) return;
  try {
    insertStmt.run(user?._id || null, user?.email || null, action, String(details).slice(0, 500));
  } catch (err) {
    console.error('[activity] failed to log:', err.message);
  }
}

function safe(fn, fallback) {
  if (!db) return fallback;
  try { return fn(); } catch (err) {
    console.error('[activity] query failed:', err.message);
    return fallback;
  }
}

module.exports = {
  logActivity,
  listActivity: (limit = 100) => safe(() => listStmt.all(limit), []),
  allActivity: () => safe(() => allStmt.all(), []),
  activityCount: () => safe(() => countStmt.get().c, 0),
};
