require('dotenv').config();
const { initStore, getStore } = require('./config/db');
const { seedIfEmpty } = require('./seed');
const { printBanner } = require('./presentation');
const { isProduction, jwtSecret } = require('./config/env');
const app = require('./app');

// Render (and most hosts) inject PORT; locally we default to 5000.
const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';

if (isProduction) {
  jwtSecret(); // prints a clear warning if JWT_SECRET is missing
  if (!process.env.MONGODB_URI) {
    console.error('[config] WARNING: MONGODB_URI is not set in production. '
      + 'Falling back to the local JSON file store, whose data is lost on '
      + 'every redeploy/restart on hosts like Render. Set MONGODB_URI to '
      + 'your MongoDB Atlas connection string.');
  }
  if (!process.env.CORS_ORIGIN) {
    console.warn('[config] CORS_ORIGIN is not set — only local dev origins '
      + 'are allowed. Set CORS_ORIGIN to your frontend URL '
      + '(e.g. https://skillswap.vercel.app).');
  }
}

initStore()
  .then(seedIfEmpty)
  .then(() => {
    app.listen(PORT, HOST, () => printBanner({ port: PORT, storeMode: getStore().mode }));
  })
  .catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
