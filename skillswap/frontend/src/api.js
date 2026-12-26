// Tiny fetch wrapper: attaches the login token, parses JSON, and turns
// failures into messages a person can act on.
// API base URL. Local dev leaves VITE_API_URL unset and uses the Vite
// proxy at /api (see vite.config.js). In production set VITE_API_URL to
// the deployed backend, e.g. https://skillswap-api.onrender.com/api
// (the trailing /api is added automatically if you forget it).
function resolveApiBase() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
  if (!raw) return '/api';
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}
export const API_BASE = resolveApiBase();
const IS_DEPLOYED = Boolean((import.meta.env.VITE_API_URL || '').trim());

// Uploaded files (avatars) are served by the backend, so in production
// their /uploads/... paths need the backend origin in front.
export function assetUrl(path) {
  if (!path) return path;
  if (/^https?:\/\//.test(path)) return path;
  if (!IS_DEPLOYED) return path;
  return `${API_BASE.replace(/\/api$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

const TOKEN_KEY = 'skillswap_token';
const USER_KEY = 'skillswap_user';

export const authStore = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  get user() { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; } },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event('skillswap-user'));
  },
  saveUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event('skillswap-user'));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event('skillswap-user'));
  },
};

const BACKEND_DOWN = IS_DEPLOYED
  ? 'Cannot reach the SkillSwap server. It may be waking up from sleep — '
    + 'wait about a minute and try again.'
  : 'Cannot reach the SkillSwap server. Make sure the backend terminal is '
    + 'running (npm.cmd start inside skillswap\\backend), then try again.';

// A 404 "Route not found" on a real app endpoint means the backend terminal
// is still running an older copy of the project (e.g. from before Messages
// existed) while the frontend is new.
export const OLD_BACKEND = IS_DEPLOYED
  ? 'The deployed backend is running an old version of SkillSwap. '
    + 'Redeploy the backend (Render → Manual Deploy), then refresh this page.'
  : 'The backend is running an old version of SkillSwap. '
    + 'Stop the backend terminal (Ctrl+C), then run npm.cmd start again from the '
    + 'new skillswap\\backend folder, and refresh this page.';

const EXPECTED_FEATURES = ['messages', 'join-links'];

// Warn (don't block) if the running backend predates this frontend.
export async function checkBackend() {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return { outdated: false };
    const data = await res.json();
    const features = Array.isArray(data.features) ? data.features : [];
    return { outdated: !EXPECTED_FEATURES.every((f) => features.includes(f)), version: data.version };
  } catch {
    return { outdated: false };
  }
}

async function request(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new Error(BACKEND_DOWN);
  }
  return res;
}

export async function api(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  if (authStore.token) headers.Authorization = `Bearer ${authStore.token}`;
  let payload;
  if (formData) { payload = formData; }
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await request(`${API_BASE}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* non-JSON */ }
  if (!res.ok) {
    // A proxy 5xx with no JSON body means the backend terminal is not running.
    if (!data && res.status >= 500) throw new Error(BACKEND_DOWN);
    // Exact "Route not found" = endpoint missing = old backend still running.
    // (Legit 404s like "Receiver not found" keep their own message.)
    if (res.status === 404 && data && data.error === 'Route not found') throw new Error(OLD_BACKEND);
    const message = (data && data.error) || `Request failed (${res.status})`;
    // Session expired or account removed: back to login instead of dead errors.
    if (res.status === 401 && authStore.token && !path.startsWith('/auth/')) {
      authStore.clear();
      window.location.assign('/login');
      throw new Error('Your session expired — please log in again.');
    }
    throw new Error(message);
  }
  return data;
}

// For the CSV download (needs the auth header, so fetch as blob).
export async function downloadCsv() {
  const res = await request(`${API_BASE}/admin/activity.csv`, {
    headers: { Authorization: `Bearer ${authStore.token}` },
  });
  if (!res.ok) {
    let message = 'CSV download failed — please try again.';
    try { const d = await res.json(); if (d.error) message = d.error; } catch { /* keep default */ }
    if (res.status === 404 && message === 'Route not found') message = OLD_BACKEND;
    if (res.status >= 500) message = BACKEND_DOWN;
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'skillswap-activity.csv'; a.click();
  URL.revokeObjectURL(url);
}
