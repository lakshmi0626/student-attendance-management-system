require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const db = require('./db');

function validateEnv() {
  const required = ['JWT_SECRET', 'DB_HOST', 'DB_USER', 'DB_NAME'];
  const missing = required.filter(key => !process.env[key] || !String(process.env[key]).trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (process.env.JWT_SECRET.length < 32) {
    console.warn('Warning: JWT_SECRET should be at least 32 characters for production security.');
  }
}

function buildCorsOptions() {
  const rawOrigins = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const allowedOrigins = rawOrigins.split(',').map(origin => origin.trim()).filter(Boolean);
  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(Object.assign(new Error('Not allowed by CORS'), { status: 403 }));
    },
    credentials: true
  };
}

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'attendance-api' }));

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
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A record with these details already exists.' });
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Referenced record does not exist.' });
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

const port = Number(process.env.PORT || 5000);
let server;

function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully...`);
  const closePool = () => db.end().catch(() => {}).finally(() => process.exit(0));
  if (server) {
    server.close(closePool);
  } else {
    closePool();
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

Promise.resolve()
  .then(validateEnv)
  .then(seedAdmin)
  .then(() => {
    server = app.listen(port, () => console.log(`API running at http://localhost:${port}`));
  })
  .catch(err => {
    console.error('Startup failed:', err);
    process.exit(1);
  });
