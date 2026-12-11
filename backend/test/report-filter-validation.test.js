const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-chars';
const dbPath = require.resolve('../src/db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: async () => [[]] } };
const routes = require('../src/routes');

function request(url) {
  const app = express(); app.use('/api', routes);
  const token = jwt.sign({ id: 1, role: 'ADMIN' }, process.env.JWT_SECRET);
  return new Promise((resolve, reject) => {
    const requestPath = `/api${url}`;
    const req = new EventEmitter(); Object.assign(req, { method: 'GET', url: requestPath, originalUrl: requestPath, headers: { authorization: `Bearer ${token}` } });
    const chunks = []; const res = new EventEmitter(); res.statusCode = 200; res.locals = {};
    res.setHeader = () => {}; res.getHeader = () => undefined; res.removeHeader = () => {};
    res.status = n => (res.statusCode = n, res);
    res.writeHead = n => (res.statusCode = n, res);
    res.write = x => (chunks.push(Buffer.from(String(x))), true);
    res.end = x => { if (x) res.write(x); let body = Buffer.concat(chunks).toString(); try { body = JSON.parse(body); } catch {} resolve({ status: res.statusCode, body }); };
    res.json = x => (res.end(JSON.stringify(x)), res);
    app.handle(req, res, e => e ? reject(e) : resolve({ status: 404 }));
  });
}

describe('admin report filter validation', () => {
  it('rejects dates that do not use YYYY-MM-DD', async () => {
    const result = await request('/admin/reports?from=11-12-2026');
    assert.equal(result.status, 400);
    assert.match(result.body.message, /YYYY-MM-DD/);
  });
  it('rejects a start date after the end date', async () => {
    const result = await request('/admin/reports/summary?from=2026-12-12&to=2026-12-01');
    assert.equal(result.status, 400);
    assert.match(result.body.message, /after end date/);
  });
});
