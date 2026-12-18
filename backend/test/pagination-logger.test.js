const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createRequestLogger } = require('../src/request-logger');
const { parsePaginationQuery, buildPaginatedResponse } = require('../src/pagination-helper');

test('parses valid pagination, sorting, and search parameters', () => {
  const result = parsePaginationQuery(
    { page: '2', pageSize: '25', sortBy: 'name', sortDir: 'asc', search: '  Aarav  ' },
    { allowedSorts: { id: 'u.id', name: 'u.name' }, defaultSort: 'id', defaultDir: 'DESC' }
  );

  assert.equal(result.error, undefined);
  assert.deepEqual(result.value, {
    page: 2,
    pageSize: 25,
    offset: 25,
    sortKey: 'name',
    sortColumn: 'u.name',
    sortDir: 'ASC',
    search: 'Aarav'
  });
});

test('rejects invalid pagination bounds and unsupported sort fields', () => {
  const opts = { allowedSorts: { id: 'u.id' }, defaultSort: 'id' };
  assert.ok(parsePaginationQuery({ page: '0' }, opts).error);
  assert.ok(parsePaginationQuery({ pageSize: '101' }, opts).error);
  assert.ok(parsePaginationQuery({ sortBy: 'password_hash' }, opts).error);
  assert.ok(parsePaginationQuery({ sortDir: 'SIDEWAYS' }, opts).error);
});

test('builds standardized paginated response envelope', () => {
  const response = buildPaginatedResponse(
    [{ id: 1 }, { id: 2 }],
    45,
    { page: 2, pageSize: 20, sortKey: 'id', sortDir: 'DESC' },
    { summary: { total: 45 } }
  );

  assert.equal(response.pagination.totalPages, 3);
  assert.equal(response.pagination.hasNext, true);
  assert.equal(response.pagination.hasPrev, true);
  assert.equal(response.summary.total, 45);
});

test('logs structured JSON request telemetry and sets X-Request-Id', () => {
  const entries = [];
  const middleware = createRequestLogger({ logger: msg => entries.push(JSON.parse(msg)) });
  const req = { method: 'GET', originalUrl: '/api/admin/students', headers: {}, user: { id: 1, role: 'ADMIN' } };
  const headers = {};
  const res = new EventEmitter();
  res.statusCode = 200;
  res.setHeader = (k, v) => { headers[k] = v; };

  let calledNext = false;
  middleware(req, res, () => { calledNext = true; });
  assert.equal(calledNext, true);
  assert.ok(headers['X-Request-Id']);

  res.emit('finish');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].method, 'GET');
  assert.equal(entries[0].role, 'ADMIN');
  assert.equal(entries[0].status, 200);
});
