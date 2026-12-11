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
seedAdmin().then(() => app.listen(port, () => console.log(`API running at http://localhost:${port}`)))
  .catch(err => { console.error('Startup failed:', err); process.exit(1); });
