const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { auth, allow, validatePositiveIntParam, asyncHandler } = require('../src/middleware');

const secret = 'middleware-test-secret-with-more-than-32-chars';

function response() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

describe('authentication middleware', () => {
  it('rejects a missing bearer token', () => {
    const res = response();
    let nextCalled = false;
    auth({ headers: {} }, res, () => { nextCalled = true; });
    assert.equal(res.statusCode, 401);
    assert.equal(nextCalled, false);
  });

  it('rejects an empty bearer token', () => {
    const res = response();
    auth({ headers: { authorization: 'Bearer   ' } }, res, () => {});
    assert.equal(res.statusCode, 401);
  });

  it('rejects a token signed with another secret', () => {
    const previous = process.env.JWT_SECRET;
    process.env.JWT_SECRET = secret;
    try {
      const token = jwt.sign({ id: 3, role: 'STUDENT' }, 'different-secret');
      const res = response();
      auth({ headers: { authorization: `Bearer ${token}` } }, res, () => {});
      assert.equal(res.statusCode, 401);
    } finally {
      if (previous === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previous;
    }
  });

  it('attaches verified claims and continues for a valid token', () => {
    process.env.JWT_SECRET = secret;
    const token = jwt.sign({ id: 3, role: 'STUDENT' }, secret);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = response();
    let nextCalled = false;
    auth(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.user.id, 3);
  });

  it('fails closed when the server secret is absent', () => {
    const previous = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      const res = response();
      auth({ headers: { authorization: 'Bearer any-token' } }, res, () => {});
      assert.equal(res.statusCode, 500);
    } finally {
      process.env.JWT_SECRET = previous;
    }
  });
});

describe('role authorization middleware', () => {
  it('allows a matching role', () => {
    let nextCalled = false;
    const res = response();
    allow('ADMIN')({ user: { role: 'ADMIN' } }, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  });

  it('denies a different role', () => {
    const res = response();
    allow('ADMIN')({ user: { role: 'STUDENT' } }, res, () => {});
    assert.equal(res.statusCode, 403);
  });
});

describe('positive integer route parameter middleware', () => {
  it('normalizes a valid positive integer', () => {
    const req = { params: { id: '0042' } };
    let nextCalled = false;
    validatePositiveIntParam('id')(req, response(), () => { nextCalled = true; });
    assert.equal(req.params.id, '42');
    assert.equal(nextCalled, true);
  });

  for (const value of ['0', '-1', '1.5', 'abc', '']) {
    it(`rejects invalid id value ${JSON.stringify(value)}`, () => {
      const res = response();
      let nextCalled = false;
      validatePositiveIntParam('id')({ params: { id: value } }, res, () => { nextCalled = true; });
      assert.equal(res.statusCode, 400);
      assert.equal(nextCalled, false);
    });
  }
});

describe('async route wrapper', () => {
  it('forwards rejected promises to Express error handling', async () => {
    const expected = new Error('expected test failure');
    let forwarded;
    const handler = asyncHandler(async () => { throw expected; });
    handler({}, {}, err => { forwarded = err; });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(forwarded, expected);
  });
});