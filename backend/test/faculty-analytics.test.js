const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateRate, buildFacultyAnalytics } = require('../src/faculty-analytics');

test('calculates a zero-safe attendance rate', () => {
  assert.equal(calculateRate(3, 4), 75);
  assert.equal(calculateRate(0, 0), 0);
});

test('aggregates faculty workload and attendance across assigned subjects', () => {
  const result = buildFacultyAnalytics([
    { assignment_id: 2, subject_id: 8, subject_name: 'Networks', year_level: 2, section: 'A',
      sessions_conducted: 4, total_records: 40, present: 30, absent: 8, late: 2 },
    { assignment_id: 1, subject_id: 7, subject_name: 'Databases', year_level: 2, section: 'B',
      sessions_conducted: 2, total_records: 20, present: 18, absent: 2, late: 0 }
  ], [
    { session_id: 44, subject_name: 'Networks', year_level: 2, section: 'A',
      session_date: '2026-12-10', period_label: 'Period 1', total_students: 10,
      present_count: 8, absent_count: 1, late_count: 1 }
  ]);

  assert.deepEqual(result.totals, {
    sessionsConducted: 6, totalRecords: 60, present: 48, absent: 10, late: 2,
    attendanceRate: 80, subjectsTracked: 2
  });
  assert.equal(result.subjects[0].subjectName, 'Networks');
  assert.equal(result.subjects[0].attendanceRate, 75);
  assert.equal(result.recentSessions[0].present, 8);
});

test('handles empty assignment and session results', () => {
  assert.deepEqual(buildFacultyAnalytics(), {
    totals: { sessionsConducted: 0, totalRecords: 0, present: 0, absent: 0, late: 0, attendanceRate: 0, subjectsTracked: 0 },
    subjects: [],
    recentSessions: []
  });
});
