require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { createRequestLogger } = require('./request-logger');
const app = express();
app.use(helmet());
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins }));
app.use(express.json({ limit: '1mb' }));
app.use(createRequestLogger());
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'attendance-api' }));
app.get('/api/health/ready', async (req, res) => {
  try {
    await db.checkConnection();
    res.json({ status: 'ready', service: 'attendance-api', database: 'ok' });
  } catch (err) {
    console.error('Readiness check failed:', err.message);
    res.status(503).json({ status: 'not_ready', service: 'attendance-api', database: 'unavailable' });
  }
});

async function seedAdmin() {
  const [rows] = await db.query('SELECT id FROM users WHERE email=?', [process.env.ADMIN_EMAIL || 'admin@college.edu']);
  if (!rows.length) {
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@12345', 12);
    await db.query('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)',
      [process.env.ADMIN_NAME || 'College Administrator', process.env.ADMIN_EMAIL || 'admin@college.edu', hash, 'ADMIN']);
    console.log('Default admin created. Change its password after first login.');
  }
}
app.use('/api', require('./routes'));
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must contain valid JSON.' });
  }
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A record with these details already exists.' });
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Referenced record does not exist.' });
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  res.status(status).json({ message: status === 500 ? 'Internal server error' : (err.message || 'Request failed') });
});
const port = Number(process.env.PORT || 5000);
const server = seedAdmin().then(() => app.listen(port, () => console.log(`API running at http://localhost:${port}`)))
  .catch(err => { console.error('Startup failed:', err); process.exit(1); });

async function shutdown(signal) {
  console.log(`${signal} received; shutting down gracefully.`);
  const httpServer = await server;
  httpServer.close(async () => {
    try {
      await db.end();
      process.exit(0);
    } catch (err) {
      console.error('Database pool shutdown failed:', err);
      process.exit(1);
    }
  });
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
