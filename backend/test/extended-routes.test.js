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

const routesExtended = require('../src/routes-extended');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', routesExtended);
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

describe('Extended API routes', () => {
  beforeEach(() => {
    mockQueryHandler = async () => [[]];
    mockConnQueryHandler = async () => [[]];
  });

  it('rejects timetable creation on conflict with 409', async () => {
    mockQueryHandler = async sql => {
      if (sql.includes('FROM timetable_slots ts')) {
        return [[{
          id: 99,
          class_id: 1,
          faculty_id: 2,
          day_of_week: 'MON',
          period_number: 1,
          start_time: '09:00:00',
          end_time: '09:50:00',
          room_code: 'C-101',
          subject_name: 'DBMS',
          is_active: 1
        }]];
      }
      return [[]];
    };

    const res = await invokeApp(createApp(), {
      method: 'POST',
      url: '/api/admin/timetable',
      headers: { authorization: `Bearer ${tokenFor('ADMIN')}` },
      body: {
        class_id: 1,
        subject_id: 3,
        faculty_id: 5,
        day_of_week: 'MON',
        period_number: 1,
        start_time: '09:00',
        end_time: '09:50',
        room_code: 'C-202'
      }
    });

    assert.equal(res.status, 409);
    assert.ok(res.body.conflicts.length > 0);
  });

  it('forbids faculty from sending campus-wide announcements', async () => {
    const res = await invokeApp(createApp(), {
      method: 'POST',
      url: '/api/staff/announcements',
      headers: { authorization: `Bearer ${tokenFor('FACULTY', 7)}` },
      body: {
        scope: 'ALL',
        severity: 'INFO',
        title: 'Campus notice',
        message: 'Attempting to broadcast to entire campus.'
      }
    });

    assert.equal(res.status, 403);
  });

  it('returns student exam eligibility summary', async () => {
    mockQueryHandler = async () => [[{
      student_id: 1,
      student_name: 'Aarav',
      roll_number: 'CSE2401',
      class_id: 1,
      year_level: 3,
      section: 'A',
      academic_year: '2026-2027',
      department_name: 'CSE',
      subject_id: 10,
      subject_code: 'CS301',
      subject_name: 'DBMS',
      conducted: 10,
      present: 8,
      absent: 2,
      late: 0,
      override_decision: null,
      override_reason: null,
      override_by_name: null
    }]];

    const res = await invokeApp(createApp(), {
      method: 'GET',
      url: '/api/student/exam-eligibility',
      headers: { authorization: `Bearer ${tokenFor('STUDENT', 11)}` }
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.summary.eligible, 1);
    assert.equal(res.body.records[0].effectiveStatus, 'ELIGIBLE');
  });

  it('supports dry-run bulk student CSV validation', async () => {
    mockQueryHandler = async sql => {
      if (sql.includes('FROM departments')) {
        return [[{ id: 1, code: 'CSE', name: 'Computer Science' }]];
      }
      if (sql.includes('FROM classes')) {
        return [[{ id: 4, department_id: 1, year_level: 3, section: 'A', academic_year: '2026-2027' }]];
      }
      return [[]];
    };

    const res = await invokeApp(createApp(), {
      method: 'POST',
      url: '/api/admin/students/bulk-import',
      headers: { authorization: `Bearer ${tokenFor('ADMIN')}` },
      body: {
        dryRun: true,
        csvText: 'name,email,roll_number,department_code,year_level,section\nAsha Rao,asha@college.edu,CSE2410,CSE,3,A'
      }
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.validCount, 1);
    assert.equal(res.body.invalidCount, 0);
  });
});
