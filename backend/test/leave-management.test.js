const test = require('node:test');
const assert = require('node:assert/strict');
const {
  LEAVE_TYPES,
  LEAVE_STATUSES,
  MAX_LEAVE_DAYS,
  isValidDate,
  calendarDaysBetween,
  countWorkingDays,
  normalizeLeaveApplication,
  normalizeLeaveReview,
  normalizeLeaveFilter,
  rangesOverlap,
  findOverlappingLeave,
  buildLeaveSummary,
  summarizeLeaveRequests,
  buildMonthlyLeaveCalendar
} = require('../src/leave-management');

test('exposes the supported leave types and lifecycle states', () => {
  assert.deepEqual(LEAVE_TYPES, ['SICK', 'PERSONAL', 'FAMILY', 'OFFICIAL', 'OTHER']);
  assert.deepEqual(LEAVE_STATUSES, ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']);
  assert.equal(MAX_LEAVE_DAYS, 30);
});

test('validates calendar dates including leap years and impossible dates', () => {
  assert.equal(isValidDate('2028-02-29'), true);
  assert.equal(isValidDate('2027-02-29'), false);
  assert.equal(isValidDate('2026-13-01'), false);
  assert.equal(isValidDate('2026-2-01'), false);
  assert.equal(isValidDate('not-a-date'), false);
});

test('counts inclusive calendar days across month and year boundaries', () => {
  assert.equal(calendarDaysBetween('2026-12-30', '2027-01-02'), 4);
  assert.equal(calendarDaysBetween('2026-12-14', '2026-12-14'), 1);
  assert.equal(calendarDaysBetween('2026-12-15', '2026-12-14'), 0);
});

test('counts weekdays while excluding weekends and configured holidays', () => {
  assert.equal(countWorkingDays('2026-12-14', '2026-12-20'), 5);
  assert.equal(countWorkingDays('2026-12-14', '2026-12-20', ['2026-12-16']), 4);
  assert.equal(countWorkingDays('2026-12-19', '2026-12-20'), 0);
  assert.equal(countWorkingDays('bad', '2026-12-20'), 0);
});

test('normalizes a valid leave application', () => {
  assert.deepEqual(normalizeLeaveApplication({
    start_date: '2026-12-15',
    end_date: '2026-12-16',
    leave_type: ' sick ',
    reason: 'Medical appointment and recovery.'
  }, '2026-12-14'), {
    value: {
      startDate: '2026-12-15',
      endDate: '2026-12-16',
      leaveType: 'SICK',
      reason: 'Medical appointment and recovery.',
      durationDays: 2
    }
  });
});

test('rejects malformed, past and reversed date ranges', () => {
  const base = { leave_type: 'PERSONAL', reason: 'Personal family responsibility.' };
  assert.ok(normalizeLeaveApplication({ ...base, start_date: '2026-02-30', end_date: '2026-03-01' }, '2026-02-01').error);
  assert.ok(normalizeLeaveApplication({ ...base, start_date: '2026-01-31', end_date: '2026-02-02' }, '2026-02-01').error);
  assert.ok(normalizeLeaveApplication({ ...base, start_date: '2026-02-05', end_date: '2026-02-04' }, '2026-02-01').error);
});

test('rejects leave periods beyond the configured maximum', () => {
  assert.ok(normalizeLeaveApplication({
    start_date: '2026-12-15',
    end_date: '2027-01-14',
    leave_type: 'OTHER',
    reason: 'A sufficiently detailed explanation.'
  }, '2026-12-14').error);
});

test('validates leave category and reason length', () => {
  const dates = { start_date: '2026-12-15', end_date: '2026-12-16' };
  assert.ok(normalizeLeaveApplication({ ...dates, leave_type: 'UNPAID', reason: 'Valid explanation for leave.' }, '2026-12-14').error);
  assert.ok(normalizeLeaveApplication({ ...dates, leave_type: 'SICK', reason: 'short' }, '2026-12-14').error);
  assert.ok(normalizeLeaveApplication({ ...dates, leave_type: 'SICK', reason: 'x'.repeat(1001) }, '2026-12-14').error);
});

test('normalizes faculty decisions and optional reviewer notes', () => {
  assert.deepEqual(normalizeLeaveReview({
    decision: ' approved ',
    reviewer_note: ' Documents checked. '
  }), { value: { decision: 'APPROVED', reviewerNote: 'Documents checked.' } });
  assert.deepEqual(normalizeLeaveReview({ decision: 'REJECTED', reviewer_note: 'Insufficient details.' }), {
    value: { decision: 'REJECTED', reviewerNote: 'Insufficient details.' }
  });
});

test('requires a meaningful rejection reason and rejects unknown decisions', () => {
  assert.ok(normalizeLeaveReview({ decision: 'REJECTED' }).error);
  assert.ok(normalizeLeaveReview({ decision: 'WAITING' }).error);
  assert.ok(normalizeLeaveReview({ decision: 'APPROVED', reviewer_note: 'x'.repeat(501) }).error);
});

test('validates status filters and supports an unfiltered request', () => {
  assert.deepEqual(normalizeLeaveFilter(undefined), { value: null });
  assert.deepEqual(normalizeLeaveFilter(' pending '), { value: 'PENDING' });
  assert.deepEqual(normalizeLeaveFilter('cancelled'), { value: 'CANCELLED' });
  assert.ok(normalizeLeaveFilter('ARCHIVED').error);
});

test('detects intersecting date ranges but not adjacent date ranges', () => {
  assert.equal(rangesOverlap('2026-12-10', '2026-12-12', '2026-12-12', '2026-12-14'), true);
  assert.equal(rangesOverlap('2026-12-10', '2026-12-12', '2026-12-13', '2026-12-14'), false);
});

test('ignores rejected and cancelled requests when checking overlap', () => {
  const rows = [
    { id: 1, status: 'REJECTED', start_date: '2026-12-15', end_date: '2026-12-16' },
    { id: 2, status: 'CANCELLED', start_date: '2026-12-15', end_date: '2026-12-16' },
    { id: 3, status: 'APPROVED', start_date: '2026-12-20', end_date: '2026-12-21' }
  ];
  assert.equal(findOverlappingLeave(rows, '2026-12-15', '2026-12-16'), null);
  assert.equal(findOverlappingLeave(rows, '2026-12-20', '2026-12-22').id, 3);
  assert.equal(findOverlappingLeave(rows, '2026-12-20', '2026-12-22', 3), null);
});

test('builds a stable summary for leave request rows', () => {
  const result = buildLeaveSummary({
    id: '12', student_id: '7', student_name: 'Test Student',
    roll_number: 'CS-007', year_level: 2, section: 'A',
    leave_type: 'SICK', start_date: '2026-12-15', end_date: '2026-12-16',
    working_days: '2', reason: 'Medical appointment and recovery.',
    status: 'PENDING', reviewer_name: null, reviewer_note: null,
    reviewed_at: null, created_at: '2026-12-14 10:00:00',
    updated_at: '2026-12-14 10:00:00'
  });
  assert.equal(result.id, 12);
  assert.equal(result.studentId, 7);
  assert.equal(result.className, 'Year 2 · A');
  assert.equal(result.calendarDays, 2);
  assert.equal(result.workingDays, 2);
  assert.equal(result.reviewerName, null);
});

test('summarizes counts and requested calendar days by lifecycle state', () => {
  const result = summarizeLeaveRequests([
    { status: 'PENDING', start_date: '2026-12-15', end_date: '2026-12-16' },
    { status: 'APPROVED', start_date: '2026-12-20', end_date: '2026-12-20' },
    { status: 'REJECTED', start_date: '2026-12-22', end_date: '2026-12-23' },
    { status: 'CANCELLED', start_date: '2026-12-24', end_date: '2026-12-24' }
  ]);
  assert.deepEqual(result, { total: 4, PENDING: 1, APPROVED: 1, REJECTED: 1, CANCELLED: 1, calendarDays: 6 });
});

test('returns only approved requests intersecting the requested month', () => {
  const result = buildMonthlyLeaveCalendar([
    { id: 1, status: 'APPROVED', start_date: '2026-12-30', end_date: '2027-01-02', student_name: 'A' },
    { id: 2, status: 'PENDING', start_date: '2026-12-15', end_date: '2026-12-16' },
    { id: 3, status: 'APPROVED', start_date: '2026-11-30', end_date: '2026-12-02', student_name: 'B' }
  ], '2026-12');
  assert.deepEqual(result.map(item => item.requestId), [1, 3]);
});
