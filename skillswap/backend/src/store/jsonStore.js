// Demo-mode store: persists collections to backend/data/db.json.
// Implements the same repository interface as the Mongoose store so
// controllers never know which backend is active.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const COLLECTIONS = ['users', 'skills', 'requests', 'sessions', 'reviews', 'notifications', 'messages'];

let db = null;

function load() {
  if (db) return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { db = null; }
  }
  if (!db || typeof db !== 'object') db = {};
  for (const c of COLLECTIONS) if (!Array.isArray(db[c])) db[c] = [];
  return db;
}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE); // atomic-ish replace
}

function repo(collection) {
  return {
    async all() { return load()[collection].map((d) => ({ ...d })); },
    async getById(id) {
      const doc = load()[collection].find((d) => d._id === id);
      return doc ? { ...doc } : null;
    },
    async insert(doc) {
      load()[collection].push(doc);
      save();
      return { ...doc };
    },
    async update(id, patch) {
      const arr = load()[collection];
      const i = arr.findIndex((d) => d._id === id);
      if (i === -1) return null;
      arr[i] = { ...arr[i], ...patch, updatedAt: new Date().toISOString() };
      save();
      return { ...arr[i] };
    },
    async remove(id) {
      const arr = load()[collection];
      const i = arr.findIndex((d) => d._id === id);
      if (i === -1) return false;
      arr.splice(i, 1);
      save();
      return true;
    },
  };
}

module.exports = {
  mode: 'json-file (demo fallback — set MONGODB_URI for real MongoDB)',
  users: repo('users'),
  skills: repo('skills'),
  requests: repo('requests'),
  sessions: repo('sessions'),
  reviews: repo('reviews'),
  notifications: repo('notifications'),
  messages: repo('messages'),
};
