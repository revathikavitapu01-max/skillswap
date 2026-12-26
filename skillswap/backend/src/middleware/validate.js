// Small validation helpers used as route middleware / in controllers.
function requireFields(fields) {
  return (req, res, next) => {
    for (const f of fields) {
      const v = req.body ? req.body[f] : undefined;
      if (v === undefined || v === null || String(v).trim() === '') {
        return res.status(400).json({ error: `Field '${f}' is required` });
      }
    }
    next();
  };
}

const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || ''));

// Central error handler — keeps error responses consistent JSON.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File too large (max 2 MB)' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body was not valid JSON' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request is too large' });
  }
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error — please try again' : (err.message || 'Request failed') });
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { requireFields, isEmail, errorHandler, asyncHandler };
