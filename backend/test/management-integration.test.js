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

const routesManagement = require('../src/routes-management');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', routesManagement);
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

    app.handle(req, res, reject);
  });
}

function tokenFor(role, id = 1) {
  return jwt.sign({ id, name: `${role} User`, email: `${role.toLowerCase()}@college.edu`, role }, process.env.JWT_SECRET);
}

describe('Management & Pagination API routes', () => {
  beforeEach(() => {
    mockQueryHandler = async () => [[]];
    mockConnQueryHandler = async () => [[]];
  });

  it('paginates and summarizes filtered admin reports', async () => {
    mockQueryHandler = async sql => {
      if (sql.includes('COUNT(*) total')) {
        return [[{ total: 25, present: 20, absent: 4, late: 1 }]];
      }
      if (sql.includes('SELECT a.id, u.name student_name')) {
        return [[{
          id: 101,
          student_name: 'Aarav Patel',
          roll_number: 'CSE2401',
          subject_name: 'DBMS',
          subject_code: 'CS301',
          session_date: '2026-12-18',
          period_label: 'Period 1',
          status: 'PRESENT',
          year_level: 3,
          section: 'A',
          department_name: 'CSE'
        }]];
      }
      return [[]];
    };

    const res = await invokeApp(createApp(), {
      method: 'GET',
      url: '/api/admin/reports/search?page=2&pageSize=10&status=PRESENT&sortBy=student_name&sortDir=ASC',
      headers: { authorization: `Bearer ${tokenFor('ADMIN')}` }
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.summary.total, 25);
    assert.equal(res.body.summary.percentage, 80);
    assert.equal(res.body.pagination.totalPages, 3);
    assert.equal(res.body.items[0].roll_number, 'CSE2401');
  });

  it('rejects unsupported sort fields on /admin/reports/search', async () => {
    const res = await invokeApp(createApp(), {
      method: 'GET',
      url: '/api/admin/reports/search?sortBy=unknown_col',
      headers: { authorization: `Bearer ${tokenFor('ADMIN')}` }
    });

    assert.equal(res.status, 400);
  });

  it('processes bulk faculty attendance transactionally and records history', async () => {
    const historyInserts = [];
    mockQueryHandler = async sql => {
      if (sql.includes('SELECT id FROM faculty WHERE user_id')) return [[{ id: 3 }]];
      if (sql.includes('FROM faculty_assignments')) return [[{ id: 9 }]];
      return [[]];
    };
    mockConnQueryHandler = async (sql, params) => {
      if (sql.includes('SELECT id FROM students WHERE class_id')) return [[{ id: 10 }, { id: 11 }]];
      if (sql.includes('INSERT INTO attendance_sessions')) return [{ insertId: 77 }];
      if (sql.includes('SELECT id, status FROM attendance')) return [[]];
      if (sql.includes('INSERT INTO attendance ')) return [{ insertId: 200 }];
      if (sql.includes('INSERT INTO attendance_change_history')) {
        historyInserts.push(params);
        return [{ insertId: 1 }];
      }
      return [[]];
    };

    const res = await invokeApp(createApp(), {
      method: 'POST',
      url: '/api/faculty/attendance/bulk',
      headers: { authorization: `Bearer ${tokenFor('FACULTY', 5)}` },
      body: {
        class_id: 1,
        subject_id: 2,
        sessions: [
          {
            session_date: '2026-12-17',
            period_label: 'Period 1',
            records: [
              { student_id: 10, status: 'PRESENT' },
              { student_id: 11, status: 'ABSENT' }
            ]
          }
        ]
      }
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.sessionsProcessed, 1);
    assert.equal(res.body.recordsProcessed, 2);
    assert.equal(historyInserts.length, 2);
  });

  it('enforces student role on /student/attendance-history', async () => {
    const res = await invokeApp(createApp(), {
      method: 'GET',
      url: '/api/student/attendance-history',
      headers: { authorization: `Bearer ${tokenFor('FACULTY', 5)}` }
    });

    assert.equal(res.status, 403);
  });
});
