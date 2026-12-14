const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TARGET_PERCENTAGE,
  MAX_SCENARIO_SESSIONS,
  boundedCount,
  attendanceRate,
  sessionsNeeded,
  projectSubject,
  buildAttendanceForecast
} = require('../src/attendance-forecast');

const subjects = [
  { subject_id: 4, subject_name: 'Computer Networks', conducted: 20, present: 13, absent: 6, late: 1 },
  { subject_id: 7, subject_name: 'Database Systems', conducted: 16, present: 14, absent: 2, late: 0 }
];

test('uses the shared institutional attendance target', () => {
  assert.equal(TARGET_PERCENTAGE, 75);
});

test('validates scenario session counts as bounded whole numbers', () => {
  assert.deepEqual(boundedCount('4', 'Present'), { value: 4 });
  assert.ok(boundedCount('-1', 'Present').error);
  assert.ok(boundedCount('1.5', 'Present').error);
  assert.ok(boundedCount('many', 'Present').error);
  assert.ok(boundedCount(MAX_SCENARIO_SESSIONS + 1, 'Present').error);
});

test('calculates attendance rates without allowing impossible present counts', () => {
  assert.equal(attendanceRate(6, 8), 75);
  assert.equal(attendanceRate(10, 8), 100);
  assert.equal(attendanceRate(-2, 8), 0);
  assert.equal(attendanceRate(0, 0), 0);
});

test('calculates minimum future present sessions for the 75 percent target', () => {
  assert.equal(sessionsNeeded(6, 10), 2);
  assert.equal(sessionsNeeded(8, 10), 0);
  assert.equal(sessionsNeeded(0, 0), 0);
});

test('projects a subject using both hypothetical present and absent sessions', () => {
  const row = projectSubject(subjects[0], 3, 1);
  assert.equal(row.projectedConducted, 24);
  assert.equal(row.projectedPresent, 16);
  assert.equal(row.projectedPercentage, 66.7);
  assert.equal(row.changePercentagePoints, 1.7);
  assert.equal(row.status, 'BELOW_TARGET');
});

test('a successful attendance scenario can move a subject to the target', () => {
  const row = projectSubject(subjects[0], 8, 0);
  assert.equal(row.projectedPercentage, 75);
  assert.equal(row.sessionsNeededForTarget, 0);
  assert.equal(row.status, 'ON_TRACK');
});

test('an absence-heavy scenario shows the impact of missed sessions', () => {
  const row = projectSubject(subjects[1], 1, 3);
  assert.equal(row.projectedPercentage, 75);
  assert.equal(row.projectedConducted, 20);
  assert.equal(row.projectedPresent, 15);
});

test('returns separate actual and projected totals for all subjects', () => {
  const result = buildAttendanceForecast(subjects, 4, 1);
  assert.equal(result.totals.conducted, 36);
  assert.equal(result.totals.present, 27);
  assert.equal(result.totals.projectedConducted, 46);
  assert.equal(result.totals.projectedPresent, 35);
  assert.equal(result.totals.projectedPercentage, 76.1);
  assert.equal(result.subjects.length, 2);
});

test('does not mutate source attendance records while building a forecast', () => {
  const input = structuredClone(subjects);
  buildAttendanceForecast(input, 2, 2);
  assert.deepEqual(input, subjects);
});

test('rejects invalid present scenario values', () => {
  assert.match(buildAttendanceForecast(subjects, -1, 0).error, /whole number/);
  assert.match(buildAttendanceForecast(subjects, 1.25, 0).error, /whole number/);
  assert.match(buildAttendanceForecast(subjects, 'abc', 0).error, /whole number/);
});

test('rejects invalid absent scenario values', () => {
  assert.match(buildAttendanceForecast(subjects, 0, -1).error, /whole number/);
  assert.match(buildAttendanceForecast(subjects, 0, 51).error, /whole number/);
});

test('rejects a non-array subject collection', () => {
  assert.match(buildAttendanceForecast(null, 1, 1).error, /list/);
});

test('handles subjects with no recorded attendance without division errors', () => {
  const result = buildAttendanceForecast([
    { subject_id: 9, subject_name: 'New subject', conducted: 0, present: 0, absent: 0, late: 0 }
  ], 2, 1);
  assert.equal(result.subjects[0].actualPercentage, 0);
  assert.equal(result.subjects[0].projectedPercentage, 66.7);
  assert.equal(result.subjects[0].status, 'BELOW_TARGET');
});

test('keeps each subject forecast independent when the scenario is shared', () => {
  const result = buildAttendanceForecast(subjects, 2, 0);
  assert.equal(result.subjects[0].plannedPresent, 2);
  assert.equal(result.subjects[1].plannedPresent, 2);
  assert.notEqual(result.subjects[0].actualPercentage, result.subjects[1].actualPercentage);
});

test('returns an empty but valid forecast when no subjects have records', () => {
  const result = buildAttendanceForecast([], 3, 2);
  assert.deepEqual(result.subjects, []);
  assert.equal(result.totals.projectedConducted, 0);
  assert.equal(result.totals.projectedPercentage, 0);
});

test('does not classify a forecast as on track when projected rate remains below target', () => {
  const result = buildAttendanceForecast([
    { subject_id: 1, subject_name: 'Physics', conducted: 30, present: 10, absent: 20, late: 0 }
  ], 2, 0);
  assert.equal(result.subjects[0].status, 'BELOW_TARGET');
  assert.ok(result.subjects[0].sessionsNeededForTarget > 0);
});


test('keeps the projected attendance rate at the target when future presents reach the exact boundary', () => {
  const row = projectSubject({ subject_id: 1, subject_name: 'Networks', conducted: 4, present: 2 }, 4, 0);
  assert.equal(row.projectedPercentage, 75);
  assert.equal(row.status, 'ON_TRACK');
});

test('a future absence reduces the projected percentage without changing historical counts', () => {
  const source = { subject_id: 3, subject_name: 'Operating Systems', conducted: 8, present: 7, absent: 1, late: 0 };
  const row = projectSubject(source, 0, 2);
  assert.equal(row.actualPercentage, 87.5);
  assert.equal(row.projectedPercentage, 70);
  assert.equal(source.conducted, 8);
  assert.equal(source.present, 7);
});

test('reports a zero percentage-point change when no future sessions are planned', () => {
  const result = buildAttendanceForecast(subjects, 0, 0);
  assert.equal(result.totals.actualPercentage, result.totals.projectedPercentage);
  assert.equal(result.subjects[0].changePercentagePoints, 0);
});

test('preserves late-arrival counts separately from present attendance', () => {
  const result = buildAttendanceForecast([
    { subject_id: 2, subject_name: 'Algorithms', conducted: 10, present: 6, absent: 2, late: 2 }
  ], 2, 0);
  assert.equal(result.subjects[0].late, 2);
  assert.equal(result.subjects[0].actualPercentage, 60);
  assert.equal(result.subjects[0].projectedPercentage, 66.7);
});

test('supports the maximum permitted hypothetical session count', () => {
  const result = buildAttendanceForecast(subjects, 50, 50);
  assert.equal(result.scenario.plannedPresent, 50);
  assert.equal(result.scenario.plannedAbsent, 50);
});

test('does not report a positive improvement when more absences are planned', () => {
  const result = buildAttendanceForecast([
    { subject_id: 1, subject_name: 'Mathematics', conducted: 10, present: 8, absent: 2, late: 0 }
  ], 0, 3);
  assert.ok(result.subjects[0].changePercentagePoints < 0);
  assert.equal(result.subjects[0].status, 'BELOW_TARGET');
});

test('keeps overall projections weighted by actual session counts', () => {
  const result = buildAttendanceForecast([
    { subject_id: 1, subject_name: 'Small class', conducted: 2, present: 2 },
    { subject_id: 2, subject_name: 'Large class', conducted: 18, present: 9 }
  ], 0, 0);
  assert.equal(result.totals.actualPercentage, 55);
  assert.notEqual(result.totals.actualPercentage, 75);
});

test('returns stable output for repeated identical scenarios', () => {
  const first = buildAttendanceForecast(subjects, 3, 2);
  const second = buildAttendanceForecast(subjects, 3, 2);
  assert.deepEqual(first, second);
});
