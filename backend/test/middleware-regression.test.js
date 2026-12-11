const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const SECRET = 'middleware-regression-test-secret-at-least-32-chars';
process.env.JWT_SECRET = SECRET;

const { auth, allow, validatePositiveIntParam } = require('../src/middleware');

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

describe('middleware regression coverage', () => {
  it('returns 401 when the authorization header is missing', () => {
    const res = mockRes();
    auth({ headers: {} }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 401);
  });
  it('returns 401 for an empty Bearer token', () => {
    const res = mockRes();
    auth({ headers: { authorization: 'Bearer ' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 401);
  });
  it('rejects Basic authorization credentials', () => {
    const res = mockRes();
    auth({ headers: { authorization: 'Basic abc123' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 401);
  });
  it('rejects a malformed JWT', () => {
    const res = mockRes();
    auth({ headers: { authorization: 'Bearer not.a.jwt' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 401);
  });
  it('rejects an expired JWT', () => {
    const token = jwt.sign({ id: 9, role: 'STUDENT' }, SECRET, { expiresIn: -1 });
    const res = mockRes();
    auth({ headers: { authorization: `Bearer ${token}` } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 401);
  });
  it('rejects a JWT signed with a different secret', () => {
    const token = jwt.sign({ id: 9, role: 'STUDENT' }, 'a-different-secret-that-is-long-enough');
    const res = mockRes();
    auth({ headers: { authorization: `Bearer ${token}` } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 401);
  });
  it('returns a server configuration error when JWT_SECRET is absent', () => {
    const token = jwt.sign({ id: 9, role: 'STUDENT' }, SECRET);
    const previous = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    const res = mockRes();
    try {
      auth({ headers: { authorization: `Bearer ${token}` } }, res, () => assert.fail('next should not run'));
      assert.equal(res.statusCode, 500);
    } finally {
      process.env.JWT_SECRET = previous;
    }
  });
  it('attaches the verified JWT payload to the request', () => {
    const token = jwt.sign({ id: 17, role: 'FACULTY', email: 'faculty@college.edu' }, SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    let nextCalled = false;
    auth(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.user.id, 17);
    assert.equal(req.user.role, 'FACULTY');
  });
  it('trims whitespace after the Bearer prefix before verification', () => {
    const token = jwt.sign({ id: 21, role: 'ADMIN' }, SECRET);
    const req = { headers: { authorization: `Bearer   ${token}  ` } };
    const res = mockRes();
    let nextCalled = false;
    auth(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.user.id, 21);
  });
  it('denies a request when req.user is missing', () => {
    const res = mockRes();
    allow('ADMIN')({}, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 403);
  });
  it('denies a role that is not in the allow-list', () => {
    const res = mockRes();
    allow('ADMIN', 'FACULTY')({ user: { role: 'STUDENT' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 403);
  });
  it('allows a user whose role exactly matches the allowed role', () => {
    let nextCalled = false;
    allow('ADMIN')({ user: { role: 'ADMIN' } }, mockRes(), () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  });
  it('supports multiple allowed roles', () => {
    let nextCalled = false;
    allow('ADMIN', 'FACULTY')({ user: { role: 'FACULTY' } }, mockRes(), () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  });
  it('rejects a missing positive integer route parameter', () => {
    const res = mockRes();
    validatePositiveIntParam()({ params: {} }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 400);
  });
  it('rejects zero as a route identifier', () => {
    const res = mockRes();
    validatePositiveIntParam()({ params: { id: '0' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 400);
  });
  it('rejects negative route identifiers', () => {
    const res = mockRes();
    validatePositiveIntParam()({ params: { id: '-4' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 400);
  });
  it('rejects decimal route identifiers', () => {
    const res = mockRes();
    validatePositiveIntParam()({ params: { id: '2.5' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 400);
  });
  it('rejects non-numeric route identifiers', () => {
    const res = mockRes();
    validatePositiveIntParam()({ params: { id: 'student-7' } }, res, () => assert.fail('next should not run'));
    assert.equal(res.statusCode, 400);
  });
  it('normalizes a valid numeric route identifier', () => {
    const req = { params: { id: '00042' } };
    let nextCalled = false;
    validatePositiveIntParam()(req, mockRes(), () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.params.id, '42');
  });
  it('validates a custom route parameter name', () => {
    const req = { params: { studentId: '73' } };
    let nextCalled = false;
    validatePositiveIntParam('studentId')(req, mockRes(), () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.params.studentId, '73');
  });
});
