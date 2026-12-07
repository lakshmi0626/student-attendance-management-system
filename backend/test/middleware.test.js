const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-chars';

const { auth, allow, asyncHandler } = require('../src/middleware');

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
  return res;
}

describe('middleware', () => {
  it('auth returns 401 when Authorization header is missing', () => {
    const req = { headers: {} };
    const res = mockRes();
    let called = false;
    auth(req, res, () => { called = true; });
    assert.equal(called, false);
    assert.equal(res.statusCode, 401);
  });

  it('auth returns 401 for non-Bearer token', () => {
    const req = { headers: { authorization: 'Basic abc123' } };
    const res = mockRes();
    let called = false;
    auth(req, res, () => { called = true; });
    assert.equal(called, false);
    assert.equal(res.statusCode, 401);
  });

  it('auth attaches req.user and calls next for valid JWT', () => {
    const token = jwt.sign({ id: 7, role: 'ADMIN' }, process.env.JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    let called = false;
    auth(req, res, () => { called = true; });
    assert.equal(called, true);
    assert.equal(req.user.id, 7);
    assert.equal(req.user.role, 'ADMIN');
  });

  it('allow enforces role membership', () => {
    const guard = allow('ADMIN', 'FACULTY');
    const res403 = mockRes();
    let deniedNext = false;
    guard({ user: { role: 'STUDENT' } }, res403, () => { deniedNext = true; });
    assert.equal(deniedNext, false);
    assert.equal(res403.statusCode, 403);

    const resOk = mockRes();
    let allowedNext = false;
    guard({ user: { role: 'FACULTY' } }, resOk, () => { allowedNext = true; });
    assert.equal(allowedNext, true);
  });

  it('asyncHandler forwards rejected promises to next', async () => {
    const boom = new Error('boom');
    const wrapped = asyncHandler(async () => { throw boom; });
    let caught = null;
    await wrapped({}, {}, err => { caught = err; });
    assert.equal(caught, boom);
  });
});
