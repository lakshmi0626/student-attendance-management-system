const test = require('node:test');
const assert = require('node:assert/strict');
const {
  CODE_ALPHABET,
  generateCheckinCode,
  normalizeCheckinCreation,
  normalizeCheckinSubmission,
  evaluateCheckinTiming,
  formatCheckinToken
} = require('../src/checkin-service');

test('generates unambiguous alphanumeric check-in codes', () => {
  const code = generateCheckinCode(6);
  assert.equal(code.length, 6);
  for (const ch of code) {
    assert.ok(CODE_ALPHABET.includes(ch));
  }
});

test('validates check-in creation and submission payloads', () => {
  const ok = normalizeCheckinCreation({
    class_id: 2,
    subject_id: 4,
    session_date: '2026-12-18',
    duration_minutes: 20,
    grace_minutes: 5
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.value.durationMinutes, 20);
  assert.equal(ok.value.graceMinutes, 5);

  assert.ok(normalizeCheckinCreation({
    class_id: 2,
    subject_id: 4,
    duration_minutes: 10,
    grace_minutes: 15
  }).error);

  const sub = normalizeCheckinSubmission({ token_code: ' ab12cd ' });
  assert.equal(sub.value.tokenCode, 'AB12CD');
});

test('evaluates PRESENT vs LATE within grace window and rejects expired or closed tokens', () => {
  const created = new Date('2026-12-18T09:00:00.000Z');
  const expires = new Date('2026-12-18T09:20:00.000Z');
  const row = {
    id: 1,
    session_id: 10,
    class_id: 2,
    subject_id: 4,
    token_code: 'K7M9P2',
    created_at: created.toISOString(),
    expires_at: expires.toISOString(),
    grace_minutes: 5,
    is_closed: 0
  };

  assert.equal(evaluateCheckinTiming(row, new Date('2026-12-18T09:04:00.000Z')).status, 'PRESENT');
  assert.equal(evaluateCheckinTiming(row, new Date('2026-12-18T09:10:00.000Z')).status, 'LATE');
  assert.equal(evaluateCheckinTiming(row, new Date('2026-12-18T09:25:00.000Z')).allowed, false);
  assert.equal(evaluateCheckinTiming({ ...row, is_closed: 1 }, new Date('2026-12-18T09:01:00.000Z')).allowed, false);

  const formatted = formatCheckinToken(row, new Date('2026-12-18T09:05:00.000Z'));
  assert.equal(formatted.status, 'ACTIVE');
});
