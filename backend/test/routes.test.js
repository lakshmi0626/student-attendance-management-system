const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-chars';

const dbPath = require.resolve('../src/db');
let mockQueryHandler = async () => [[]];
let mockConnQueryHandler = async () => [[]];

require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params = []) => mockQueryHandler(sql, params),
    getConnection: async () => ({
      beginTransaction: async () => {},
      query: async (sql, params = []) => mockConnQueryHandler(sql, params),
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    })
  }
};

const routes = require('../src/routes');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ message: err.message });
  });
  return app;
}

function invokeApp(app, { method = 'GET', url, headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = { ...headers };
    if (body !== undefined) {
      req.body = body;
      req._body = true;
    }

    const resHeaders = {};
    const chunks = [];
    const res = new EventEmitter();
    res.statusCode = 200;
    res.locals = {};
    res.setHeader = (k, v) => { resHeaders[k.toLowerCase()] = v; };
    res.getHeader = k => resHeaders[k.toLowerCase()];
    res.removeHeader = k => { delete resHeaders[k.toLowerCase()]; };
    res.status = code => { res.statusCode = code; return res; };
    res.writeHead = (code, hdrs) => {
      res.statusCode = code;
      if (hdrs) Object.entries(hdrs).forEach(([k, v]) => res.setHeader(k, v));
      return res;
    };
    res.write = chunk => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = chunk => {
      if (chunk) res.write(chunk);
      const raw = Buffer.concat(chunks).toString('utf8');
      let parsed = raw;
      try { parsed = raw ? JSON.parse(raw) : null; } catch {}
      resolve({ status: res.statusCode, body: parsed, headers: resHeaders });
    };
    res.json = payload => {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(payload));
      return res;
    };
    res.send = payload => {
      res.end(typeof payload === 'object' ? JSON.stringify(payload) : payload);
      return res;
    };

    app.handle(req, res, err => {
      if (err) reject(err);
      else resolve({ status: 404, body: null, headers: resHeaders });
    });
  });
}

describe('API routes', () => {
  const app = createApp();

  beforeEach(() => {
    mockQueryHandler = async () => [[]];
    mockConnQueryHandler = async () => [[]];
  });

  it('POST /api/auth/login validates email and password', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'not-an-email', password: '' }
    });
    assert.equal(res.status, 400);
  });

  it('POST /api/auth/login returns token for active user with matching password', async () => {
    const hash = await bcrypt.hash('Secret@123', 4);
    mockQueryHandler = async () => [[{ id: 1, name: 'Admin', email: 'admin@college.edu', password_hash: hash, role: 'ADMIN', active: 1 }]];
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'Admin@college.edu', password: 'Secret@123' }
    });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.user.role, 'ADMIN');
  });

  it('GET /api/admin/departments enforces ADMIN role', async () => {
    const studentToken = jwt.sign({ id: 3, role: 'STUDENT' }, process.env.JWT_SECRET);
    const forbidden = await invokeApp(app, {
      method: 'GET',
      url: '/api/admin/departments',
      headers: { authorization: `Bearer ${studentToken}` }
    });
    assert.equal(forbidden.status, 403);

    mockQueryHandler = async () => [[{ id: 1, name: 'CSE', code: 'CSE' }]];
    const adminToken = jwt.sign({ id: 1, role: 'ADMIN' }, process.env.JWT_SECRET);
    const ok = await invokeApp(app, {
      method: 'GET',
      url: '/api/admin/departments',
      headers: { authorization: `Bearer ${adminToken}` }
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body[0].code, 'CSE');
  });

  it('GET /api/student/summary computes GREEN/ORANGE/RED thresholds accurately', async () => {
    const studentToken = jwt.sign({ id: 5, role: 'STUDENT' }, process.env.JWT_SECRET);
    mockQueryHandler = async () => [[
      { subject_id: 1, subject_name: 'DBMS', conducted: 10, present: 8, absent: 2, late: 0, percentage: 80 },
      { subject_id: 2, subject_name: 'OS', conducted: 10, present: 7, absent: 3, late: 0, percentage: 70 },
      { subject_id: 3, subject_name: 'CN', conducted: 10, present: 5, absent: 5, late: 0, percentage: 50 }
    ]];
    const res = await invokeApp(app, {
      method: 'GET',
      url: '/api/student/summary',
      headers: { authorization: `Bearer ${studentToken}` }
    });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.map(x => x.warning), ['GREEN', 'ORANGE', 'RED']);
  });


  it('GET /api/faculty/students requires classId', async () => {
    const token = jwt.sign({ id: 8, role: 'FACULTY' }, process.env.JWT_SECRET);
    let queried = false;
    mockQueryHandler = async () => { queried = true; return [[]]; };
    const res = await invokeApp(app, { url: '/api/faculty/students', headers: { authorization: `Bearer ${token}` } });
    assert.equal(res.status, 400);
    assert.equal(queried, false);
  });
=======

  it('POST /api/faculty/attendance rejects impossible calendar dates', async () => {
    const token = jwt.sign({ id: 8, role: 'FACULTY' }, process.env.JWT_SECRET);
    let queried = false;
    mockQueryHandler = async () => { queried = true; return [[]]; };
    const res = await invokeApp(app, { method: 'POST', url: '/api/faculty/attendance', headers: { authorization: `Bearer ${token}` }, body: { class_id: 1, subject_id: 2, session_date: '2026-02-30', records: [{ student_id: 1, status: 'PRESENT' }] } });
    assert.equal(res.status, 400);
    assert.equal(queried, false);
  });
=======

  it('GET /api/student/attendance rejects unsupported status filters', async () => {
    const token = jwt.sign({ id: 5, role: 'STUDENT' }, process.env.JWT_SECRET);
    let queried = false;
    mockQueryHandler = async () => { queried = true; return [[]]; };
    const res = await invokeApp(app, { url: '/api/student/attendance?status=EXCUSED', headers: { authorization: `Bearer ${token}` } });
    assert.equal(res.status, 400);
    assert.equal(queried, false);
  });
=======

  it('GET /api/student/attendance rejects malformed month filters', async () => {
    const token = jwt.sign({ id: 5, role: 'STUDENT' }, process.env.JWT_SECRET);
    let queried = false;
    mockQueryHandler = async () => { queried = true; return [[]]; };
    const res = await invokeApp(app, { url: '/api/student/attendance?month=2026-2', headers: { authorization: `Bearer ${token}` } });
    assert.equal(res.status, 400);
    assert.equal(queried, false);
  });

  it('GET /api/admin/reports rejects a start date after the end date', async () => {
    const token = jwt.sign({ id: 1, role: 'ADMIN' }, process.env.JWT_SECRET);
    let queried = false;
    mockQueryHandler = async () => { queried = true; return [[]]; };
    const res = await invokeApp(app, { url: '/api/admin/reports?from=2026-12-20&to=2026-12-01', headers: { authorization: `Bearer ${token}` } });
    assert.equal(res.status, 400);
    assert.equal(queried, false);
  });

  it('POST /api/admin/classes rejects an out-of-range year level', async () => {
    const adminToken = jwt.sign({ id: 1, role: 'ADMIN' }, process.env.JWT_SECRET);
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/admin/classes',
      headers: { authorization: `Bearer ${adminToken}` },
      body: { department_id: 1, year_level: 0, section: 'A', academic_year: '2026-27' }
    });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { message: 'Year level must be an integer between 1 and 6' });
  });

  it('POST /api/admin/classes rejects missing required fields before querying the database', async () => {
    let queried = false;
    mockQueryHandler = async () => { queried = true; return [[]]; };
    const adminToken = jwt.sign({ id: 1, role: 'ADMIN' }, process.env.JWT_SECRET);
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/admin/classes',
      headers: { authorization: `Bearer ${adminToken}` },
      body: { department_id: 1, year_level: 2, section: 'A' }
    });
    assert.equal(res.status, 400);
    assert.equal(queried, false);
  });

  it('POST /api/auth/login rejects inactive accounts even with a correct password', async () => {
    const hash = await bcrypt.hash('Secret@123', 4);
    mockQueryHandler = async () => [[{
      id: 9, name: 'Inactive Student', email: 'inactive@college.edu',
      password_hash: hash, role: 'STUDENT', active: 0
    }]];
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'inactive@college.edu', password: 'Secret@123' }
    });
    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { message: 'Invalid email or password' });

  });


});
