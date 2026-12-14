const test = require('node:test');
const assert = require('node:assert/strict');
const {
  classifyAttendance,
  sessionsNeededForTarget,
  countAbsenceStreak,
  buildAttendanceInsights
} = require('../src/attendance-insights');

test('classifies attendance using critical, at-risk and on-track thresholds', () => {
  assert.equal(classifyAttendance(59.9), 'CRITICAL');
  assert.equal(classifyAttendance(60), 'AT_RISK');
  assert.equal(classifyAttendance(74.9), 'AT_RISK');
  assert.equal(classifyAttendance(75), 'ON_TRACK');
});

test('calculates the minimum consecutive presents needed to reach 75 percent', () => {
  assert.equal(sessionsNeededForTarget(6, 10), 2);
  assert.equal(sessionsNeededForTarget(8, 10), 0);
  assert.equal(sessionsNeededForTarget(0, 0), 0);
});

test('counts only the newest consecutive absence streak', () => {
  assert.equal(countAbsenceStreak([
    { status: 'ABSENT' }, { status: 'ABSENT' }, { status: 'PRESENT' }, { status: 'ABSENT' }
  ]), 2);
  assert.equal(countAbsenceStreak([{ status: 'LATE' }, { status: 'ABSENT' }]), 0);
});

test('builds totals, sorted subject insights, monthly trend and actionable alerts', () => {
  const result = buildAttendanceInsights([
    { subject_id: 1, subject_name: 'Networks', conducted: 10, present: 6, absent: 3, late: 1 },
    { subject_id: 2, subject_name: 'Database', conducted: 8, present: 7, absent: 1, late: 0 }
  ], [
    { subject_id: 1, status: 'ABSENT' },
    { subject_id: 1, status: 'ABSENT' },
    { subject_id: 1, status: 'PRESENT' }
  ], [
    { month: '2026-11', conducted: 8, present: 6, absent: 1, late: 1 }
  ]);

  assert.deepEqual(result.overall, {
    conducted: 18, present: 13, absent: 4, late: 1,
    percentage: 72.2, status: 'AT_RISK'
  });
  assert.equal(result.subjects[0].subjectName, 'Networks');
  assert.equal(result.subjects[0].absenceStreak, 2);
  assert.equal(result.subjects[0].sessionsNeededForTarget, 6);
  assert.equal(result.monthlyTrend[0].percentage, 75);
  assert.equal(result.alerts.length, 1);
});
