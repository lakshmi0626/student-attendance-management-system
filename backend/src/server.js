require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const db = require('./db');
const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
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
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A record with these details already exists.' });
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Referenced record does not exist.' });
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});
const port = Number(process.env.PORT || 5000);
seedAdmin().then(() => app.listen(port, () => console.log(`API running at http://localhost:${port}`)))
  .catch(err => { console.error('Startup failed:', err); process.exit(1); });
