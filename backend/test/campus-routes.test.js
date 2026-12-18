const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const express = require('express');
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

const routesCampus = require('../src/routes-campus');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', routesCampus);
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
      res.end(payload);
      return res;
    };

    app.handle(req, res, reject);
  });
}

function tokenFor(role, id = 1) {
  return jwt.sign({ id, name: `${role} User`, email: `${role.toLowerCase()}@college.edu`, role }, process.env.JWT_SECRET);
}

describe('Campus extended routes', () => {
  beforeEach(() => {
    mockQueryHandler = async () => [[]];
    mockConnQueryHandler = async () => [[]];
  });

  it('allows a student to check in with an active token for their class', async () => {
    const now = Date.now();
    mockQueryHandler = async sql => {
      if (sql.includes('SELECT id, class_id FROM students')) {
        return [[{ id: 12, class_id: 3 }]];
      }
      if (sql.includes('FROM attendance_checkin_tokens')) {
        return [[{
          id: 5,
          session_id: 88,
          class_id: 3,
          faculty_id: 2,
          subject_name: 'DBMS',
          session_date: '2026-12-18',
          period_label: 'Period 1',
          created_at: new Date(now - 60000).toISOString(),
          expires_at: new Date(now + 600000).toISOString(),
          grace_minutes: 10,
          is_closed: 0
        }]];
      }
      return [[]];
    };

    const res = await invokeApp(createApp(), {
      method: 'POST',
      url: '/api/student/checkin',
      headers: { authorization: `Bearer ${tokenFor('STUDENT', 12)}` },
      body: { token_code: 'K7M9P2' }
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'PRESENT');
  });

  it('rejects student check-in for a different class with 403', async () => {
    mockQueryHandler = async sql => {
      if (sql.includes('SELECT id, class_id FROM students')) {
        return [[{ id: 12, class_id: 99 }]];
      }
      if (sql.includes('FROM attendance_checkin_tokens')) {
        return [[{
          id: 5,
          session_id: 88,
          class_id: 3,
          faculty_id: 2,
          subject_name: 'DBMS',
          created_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 600000).toISOString(),
          grace_minutes: 10,
          is_closed: 0
        }]];
      }
      return [[]];
    };

    const res = await invokeApp(createApp(), {
      method: 'POST',
      url: '/api/student/checkin',
      headers: { authorization: `Bearer ${tokenFor('STUDENT', 12)}` },
      body: { token_code: 'K7M9P2' }
    });

    assert.equal(res.status, 403);
  });

  it('returns student streaks and badges from /student/achievements', async () => {
    mockQueryHandler = async () => [[
      { id: 1, session_id: 1, session_date: '2026-12-10', status: 'PRESENT', subject_id: 10, subject_name: 'DBMS' },
      { id: 2, session_id: 2, session_date: '2026-12-11', status: 'PRESENT', subject_id: 10, subject_name: 'DBMS' }
    ]];

    const res = await invokeApp(createApp(), {
      method: 'GET',
      url: '/api/student/achievements',
      headers: { authorization: `Bearer ${tokenFor('STUDENT', 12)}` }
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.summary.currentStreak, 2);
    assert.equal(res.body.subjects.length, 1);
  });

  it('returns admin department analytics breakdown', async () => {
    mockQueryHandler = async sql => {
      if (sql.includes('FROM departments d')) {
        return [[{
          department_id: 1,
          department_code: 'CSE',
          department_name: 'Computer Science',
          student_count: 50,
          faculty_count: 5,
          class_count: 2,
          sessions_conducted: 10,
          total_records: 50,
          present_records: 45,
          absent_records: 5,
          late_records: 0
        }]];
      }
      return [[]];
    };

    const res = await invokeApp(createApp(), {
      method: 'GET',
      url: '/api/admin/analytics/departments',
      headers: { authorization: `Bearer ${tokenFor('ADMIN', 1)}` }
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.departments[0].departmentCode, 'CSE');
    assert.equal(res.body.departments[0].attendanceRate, 90);
  });
});
