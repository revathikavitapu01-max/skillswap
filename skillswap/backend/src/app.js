// SkillSwap Express app: middleware, health check, API routes,
// styled landing page at /, consistent error responses.
const express = require('express');
const cors = require('cors');
const path = require('path');
const routes = require('./routes');
const { errorHandler } = require('./middleware/validate');
const { getStore } = require('./config/db');
const { landingPage, errorShape } = require('./presentation');
const { VERSION, FEATURES } = require('./version');
const { isOriginAllowed } = require('./config/env');

const app = express();
app.set('trust proxy', 1); // behind Render/Vercel-style proxies in production
app.use(cors({
  origin(origin, callback) {
    if (isOriginAllowed(origin)) return callback(null, true);
    const err = new Error(`Origin ${origin} is not allowed by CORS — add it to CORS_ORIGIN`);
    err.status = 403;
    return callback(err);
  },
}));
app.use(express.json({ limit: '1mb' }));
app.use(errorShape);
const uploadsDir = path.join(__dirname, '..', 'uploads');
try { require('fs').mkdirSync(uploadsDir, { recursive: true }); } catch (err) {
  console.warn('[uploads] could not create uploads folder:', err.message);
}
app.use('/uploads', express.static(uploadsDir));

function storeMode() {
  try { return getStore().mode; } catch { return 'not-initialised'; }
}

// Styled backend home page (matches the frontend identity).
app.get('/', (req, res) => {
  res.type('html').send(landingPage({ storeMode: storeMode(), port: process.env.PORT || 5000 }));
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'SkillSwap API', version: VERSION, features: FEATURES, storeMode: storeMode() });
});
app.use('/api', routes);
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
