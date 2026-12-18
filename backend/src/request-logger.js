/**
 * Structured HTTP request logger and X-Request-Id correlation middleware.
 */
const crypto = require('crypto');

/**
 * Create a lightweight structured request logging middleware.
 */
function createRequestLogger({ logger = console.info, skipHealth = true } = {}) {
  return function requestLogger(req, res, next) {
    const startNs = process.hrtime.bigint();
    const requestId = req.headers?.['x-request-id']
      ? String(req.headers['x-request-id']).slice(0, 64)
      : crypto.randomUUID();

    if (typeof res.setHeader === 'function') {
      res.setHeader('X-Request-Id', requestId);
    }
    req.requestId = requestId;

    if (typeof res.on === 'function') {
      res.on('finish', () => {
        const path = req.originalUrl || req.url || '/';
        if (skipHealth && path.startsWith('/api/health')) return;

        const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
        const entry = {
          ts: new Date().toISOString(),
          requestId,
          method: req.method,
          path,
          status: res.statusCode,
          durationMs: Math.round(durationMs * 100) / 100,
          role: req.user?.role || 'ANON',
          userId: req.user?.id || null
        };
        logger(JSON.stringify(entry));
      });
    }

    next();
  };
}

module.exports = { createRequestLogger };
