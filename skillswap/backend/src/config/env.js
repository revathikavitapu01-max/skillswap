// Central environment handling so production misconfiguration is loud
// in the logs instead of silently insecure.
const crypto = require('crypto');

const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER);

let cachedSecret = null;
let warnedSecret = false;

// JWT signing secret. In production a missing JWT_SECRET must never fall
// back to the well-known development value (anyone could forge tokens),
// so we warn clearly and use a random per-boot secret instead — logins
// then stop working across restarts until JWT_SECRET is set properly.
function jwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (!warnedSecret) {
    warnedSecret = true;
    if (isProduction) {
      console.error('[config] WARNING: JWT_SECRET is not set in production. '
        + 'Using a random temporary secret — set JWT_SECRET in your hosting '
        + 'environment (e.g. Render → Environment) so logins survive restarts.');
    } else {
      console.warn('[config] JWT_SECRET not set — using the development secret. '
        + 'Set JWT_SECRET in backend/.env before deploying.');
    }
  }
  if (!isProduction) return 'skillswap-dev-secret';
  if (!cachedSecret) cachedSecret = crypto.randomBytes(32).toString('hex');
  return cachedSecret;
}

// Allowed browser origins for CORS. CORS_ORIGIN is a comma-separated list
// of exact origins, e.g. "https://skillswap.vercel.app". An entry like
// "https://*.vercel.app" also matches any subdomain (useful for preview
// deployments). Without CORS_ORIGIN we allow the local Vite dev servers.
const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
];

function allowedOrigins() {
  const raw = (process.env.CORS_ORIGIN || '').trim();
  if (!raw) return DEFAULT_ORIGINS;
  return raw.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
}

function isOriginAllowed(origin) {
  if (!origin) return true; // curl / health checks / same-origin
  const list = allowedOrigins();
  if (list.includes('*')) return true;
  const clean = origin.replace(/\/$/, '');
  return list.some((entry) => {
    if (entry === clean) return true;
    if (entry.includes('://*.')) {
      const suffix = entry.slice(entry.indexOf('://*.') + 4); // ".vercel.app"
      const scheme = entry.slice(0, entry.indexOf('://'));
      return clean.startsWith(`${scheme}://`) && clean.endsWith(suffix);
    }
    return false;
  });
}

module.exports = { isProduction, jwtSecret, allowedOrigins, isOriginAllowed };
