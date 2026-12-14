const test = require('node:test');
const assert = require('node:assert/strict');
const {
  REQUESTABLE_STATUSES,
  REVIEW_STATUSES,
  isPositiveInteger,
  normalizeCorrectionInput,
  normalizeReviewInput,
  normalizeRequestFilter,
  buildCorrectionRequestSummary
} = require('../src/attendance-corrections');

test('exposes only statuses that a student may request', () => {
  assert.deepEqual(REQUESTABLE_STATUSES, ['PRESENT', 'LATE']);
  assert.deepEqual(REVIEW_STATUSES, ['APPROVED', 'REJECTED']);
});

test('accepts a valid correction request and normalizes its values', () => {
  assert.deepEqual(normalizeCorrectionInput({
    attendance_id: '42',
    requested_status: ' present ',
    reason: 'I was present in the classroom.'
  }), {
    value: {
      attendanceId: 42,
      requestedStatus: 'PRESENT',
      reason: 'I was present in the classroom.'
    }
  });
});

test('rejects missing, unsafe and non-positive attendance identifiers', () => {
  for (const value of [undefined, null, '', 0, -1, 'abc', '1.5', Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(isPositiveInteger(value), false);
    assert.ok(normalizeCorrectionInput({
      attendance_id: value,
      requested_status: 'PRESENT',
      reason: 'I attended this class.'
    }).error);
  }
  assert.equal(isPositiveInteger('15'), true);
});

test('rejects statuses that students cannot request', () => {
  for (const requested_status of ['ABSENT', 'PENDING', 'APPROVED', 'UNKNOWN']) {
    assert.ok(normalizeCorrectionInput({
      attendance_id: 4,
      requested_status,
      reason: 'Please review my attendance.'
    }).error);
  }
});

test('requires a meaningful reason with a maximum length', () => {
  assert.ok(normalizeCorrectionInput({
    attendance_id: 4,
    requested_status: 'PRESENT',
    reason: 'short'
  }).error);
  assert.ok(normalizeCorrectionInput({
    attendance_id: 4,
    requested_status: 'PRESENT',
    reason: 'x'.repeat(501)
  }).error);
});

test('accepts approval and rejection decisions with normalized reviewer notes', () => {
  assert.deepEqual(normalizeReviewInput({
    decision: ' approved ',
    reviewer_note: ' Verified with the class register. '
  }), {
    value: {
      decision: 'APPROVED',
      reviewerNote: 'Verified with the class register.'
    }
  });
  assert.deepEqual(normalizeReviewInput({
    decision: 'REJECTED',
    reviewer_note: 'No supporting record.'
  }).value, {
    decision: 'REJECTED',
    reviewerNote: 'No supporting record.'
  });
});

test('requires a rejection explanation and rejects oversized review notes', () => {
  assert.ok(normalizeReviewInput({ decision: 'REJECTED' }).error);
  assert.ok(normalizeReviewInput({
    decision: 'APPROVED',
    reviewer_note: 'x'.repeat(501)
  }).error);
  assert.ok(normalizeReviewInput({ decision: 'WAITING' }).error);
});

test('validates optional request status filters', () => {
  assert.deepEqual(normalizeRequestFilter(undefined), { value: null });
  assert.deepEqual(normalizeRequestFilter(' pending '), { value: 'PENDING' });
  assert.deepEqual(normalizeRequestFilter('approved'), { value: 'APPROVED' });
  assert.deepEqual(normalizeRequestFilter('rejected'), { value: 'REJECTED' });
  assert.ok(normalizeRequestFilter('ALL').error);
});

test('maps database rows into a stable API response shape', () => {
  const result = buildCorrectionRequestSummary({
    id: '7',
    attendance_id: '42',
    student_id: '9',
    student_name: 'A Student',
    roll_number: 'CS-009',
    subject_name: 'Networks',
    session_date: '2026-12-12',
    period_label: 'Period 2',
    current_status: 'ABSENT',
    requested_status: 'PRESENT',
    reason: 'I attended this class.',
    status: 'PENDING',
    reviewer_note: null,
    reviewed_at: null,
    created_at: '2026-12-13 09:30:00'
  });

  assert.equal(result.id, 7);
  assert.equal(result.attendanceId, 42);
  assert.equal(result.studentName, 'A Student');
  assert.equal(result.currentStatus, 'ABSENT');
  assert.equal(result.status, 'PENDING');
  assert.equal(result.reviewerNote, null);
  assert.equal(result.reviewedAt, null);
});

test('does not mutate the caller supplied database row', () => {
  const row = Object.freeze({
    id: 1, attendance_id: 2, student_id: 3,
    current_status: 'ABSENT', requested_status: 'PRESENT',
    status: 'PENDING', reason: 'Attendance correction request'
  });
  const result = buildCorrectionRequestSummary(row);
  assert.equal(result.id, 1);
  assert.equal(row.status, 'PENDING');
});
