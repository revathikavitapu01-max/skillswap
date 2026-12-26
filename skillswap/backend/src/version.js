// Backend version + feature markers. The frontend reads these from
// /api/health to detect a stale backend terminal still running old code
// (which otherwise shows up as a confusing "Route not found").
const VERSION = '1.3.0';
const FEATURES = ['messages', 'join-links', 'admin-sections'];

module.exports = { VERSION, FEATURES };
