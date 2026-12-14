const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_ATTENDANCE_TARGET,
  RISK_THRESHOLDS,
  attendancePercentage,
  classifyRisk,
  calculateRiskScore,
  sessionsToTarget,
  normalizeActionItems,
  normalizeIntervention,
  normalizeProgress,
  normalizePlanStatus,
  summarizePlan,
  summarizeRiskRows,
  summarizeInterventionMetrics
} = require('../src/attendance-interventions');

const validBody = () => ({
  student_id: 12,
  subject_id: 4,
  title: 'Improve database systems attendance',
  reason: 'Attendance is below the required academic threshold.',
  target_percentage: 80,
  due_date: '2026-12-28',
  action_items: [
    { title: 'Attend all scheduled classes', description: 'Avoid unplanned absences.' },
    { title: 'Meet the faculty mentor', description: 'Discuss barriers and weekly progress.' },
    { title: 'Review missed topics' }
  ]
});

test('publishes stable target and risk thresholds', () => {
  assert.equal(DEFAULT_ATTENDANCE_TARGET, 75);
  assert.deepEqual(RISK_THRESHOLDS, { CRITICAL: 50, HIGH: 60, MEDIUM: 75 });
});

test('calculates attendance percentage with safe bounds and decimal precision', () => {
  assert.equal(attendancePercentage(7, 9), 77.8);
  assert.equal(attendancePercentage(0, 0), 0);
  assert.equal(attendancePercentage(12, 10), 100);
  assert.equal(attendancePercentage(-1, 10), 0);
});

test('classifies attendance risk without treating missing records as zero attendance', () => {
  assert.equal(classifyRisk(0, 0), 'INSUFFICIENT_DATA');
  assert.equal(classifyRisk(49.9, 10), 'CRITICAL');
  assert.equal(classifyRisk(50, 10), 'HIGH');
  assert.equal(classifyRisk(60, 10), 'MEDIUM');
  assert.equal(classifyRisk(75, 10), 'ON_TRACK');
});

test('scores multiple independent attendance risk factors', () => {
  const result = calculateRiskScore({ percentage: 45, conducted: 12, recentAbsences: 5 });
  assert.equal(result.level, 'CRITICAL');
  assert.equal(result.score, 100);
  assert.deepEqual(result.factors, ['BELOW_TARGET', 'SEVERE_ATTENDANCE_GAP', 'RECENT_ABSENCE_PATTERN']);
});

test('returns no risk score for students without recorded sessions', () => {
  assert.deepEqual(calculateRiskScore({ percentage: 0, conducted: 0 }), {
    score: 0, level: 'INSUFFICIENT_DATA', factors: []
  });
});

test('calculates the minimum future present sessions needed to reach the target', () => {
  assert.equal(sessionsToTarget(6, 10), 2);
  assert.equal(sessionsToTarget(8, 10), 0);
  assert.equal(sessionsToTarget(0, 0), 0);
  assert.equal(sessionsToTarget(4, 10, 80), 15);
});

test('normalizes action items and assigns stable identifiers', () => {
  const result = normalizeActionItems([{ title: 'Attend classes' }, { title: 'Weekly mentor meeting' }]);
  assert.equal(result.value.length, 2);
  assert.equal(result.value[0].id, 1);
  assert.equal(result.value[0].completed, false);
  assert.equal(result.value[1].completedAt, null);
});

test('rejects missing, excessive, malformed and duplicate action items', () => {
  assert.ok(normalizeActionItems([]).error);
  assert.ok(normalizeActionItems(Array.from({ length: 13 }, (_, i) => ({ title: 'Task ' + i }))).error);
  assert.ok(normalizeActionItems([{ title: 'ab' }, { title: 'Another task' }]).error);
  assert.ok(normalizeActionItems([{ title: 'Same task' }, { title: ' same task ' }]).error);
  assert.ok(normalizeActionItems([{ title: 'Task one', description: 'x'.repeat(301) }, { title: 'Task two' }]).error);
});

test('normalizes a valid intervention plan and trims user input', () => {
  const result = normalizeIntervention({ ...validBody(), title: '  Improve database systems attendance  ' }, '2026-12-14');
  assert.equal(result.value.studentId, 12);
  assert.equal(result.value.subjectId, 4);
  assert.equal(result.value.title, 'Improve database systems attendance');
  assert.equal(result.value.targetPercentage, 80);
  assert.equal(result.value.actionItems.length, 3);
});

test('allows an overall plan without a subject association', () => {
  const body = { ...validBody(), subject_id: null };
  assert.equal(normalizeIntervention(body, '2026-12-14').value.subjectId, null);
});

test('rejects invalid student and subject identifiers', () => {
  assert.ok(normalizeIntervention({ ...validBody(), student_id: 0 }, '2026-12-14').error);
  assert.ok(normalizeIntervention({ ...validBody(), subject_id: -2 }, '2026-12-14').error);
});

test('rejects short titles, reasons and out-of-range targets', () => {
  assert.ok(normalizeIntervention({ ...validBody(), title: 'Help' }, '2026-12-14').error);
  assert.ok(normalizeIntervention({ ...validBody(), reason: 'short' }, '2026-12-14').error);
  assert.ok(normalizeIntervention({ ...validBody(), target_percentage: 70 }, '2026-12-14').error);
  assert.ok(normalizeIntervention({ ...validBody(), target_percentage: 101 }, '2026-12-14').error);
});

test('requires a valid non-past ISO due date', () => {
  assert.ok(normalizeIntervention({ ...validBody(), due_date: '2026-02-30' }, '2026-12-14').error);
  assert.ok(normalizeIntervention({ ...validBody(), due_date: '2026-12-13' }, '2026-12-14').error);
  assert.ok(normalizeIntervention({ ...validBody(), due_date: '28-12-2026' }, '2026-12-14').error);
});

test('updates action completion while preserving original completion timestamps', () => {
  const initial = normalizeActionItems(validBody().action_items).value;
  const first = normalizeProgress({ completed_item_ids: [1] }, initial, '2026-12-14T10:00:00.000Z');
  assert.equal(first.value.progressPercentage, 33);
  const second = normalizeProgress({ completed_item_ids: [1, 2] }, first.value.actionItems, '2026-12-15T10:00:00.000Z');
  assert.equal(second.value.progressPercentage, 67);
  assert.equal(second.value.actionItems[0].completedAt, '2026-12-14T10:00:00.000Z');
});

test('rejects unknown or malformed completed item identifiers', () => {
  const items = normalizeActionItems(validBody().action_items).value;
  assert.ok(normalizeProgress({ completed_item_ids: ['999'] }, items).error);
  assert.ok(normalizeProgress({ completed_item_ids: '1,2' }, items).error);
});

test('validates plan lifecycle changes and completion notes', () => {
  assert.deepEqual(normalizePlanStatus({ status: 'ACTIVE' }).value, { status: 'ACTIVE', facultyNote: null });
  assert.ok(normalizePlanStatus({ status: 'COMPLETED' }).error);
  assert.equal(normalizePlanStatus({ status: 'COMPLETED', faculty_note: 'Goal achieved.' }).value.status, 'COMPLETED');
  assert.ok(normalizePlanStatus({ status: 'ARCHIVED' }).error);
  assert.ok(normalizePlanStatus({ status: 'CANCELLED', faculty_note: 'x'.repeat(501) }).error);
});

test('maps a stored plan to a stable student-facing response', () => {
  const result = summarizePlan({
    id: '9', student_id: '12', student_name: 'Student One', roll_number: 'CS012',
    year_level: 2, section: 'A', subject_id: 4, subject_name: 'Database Systems',
    title: 'Attendance recovery', reason: 'Attendance is below the target.',
    target_percentage: '80', due_date: '2026-12-28', status: 'ACTIVE',
    action_items: JSON.stringify([{ id: 1, title: 'Attend classes', completed: true }]),
    faculty_note: null, created_at: '2026-12-14', updated_at: '2026-12-14'
  });
  assert.equal(result.id, 9);
  assert.equal(result.className, 'Year 2 · A');
  assert.equal(result.progressPercentage, 100);
  assert.equal(result.subjectName, 'Database Systems');
});

test('handles malformed JSON action items without breaking plan display', () => {
  assert.deepEqual(summarizePlan({ id: 1, action_items: '{broken' }).actionItems, []);
});

test('ranks at-risk students by score and excludes on-track or empty histories', () => {
  const rows = summarizeRiskRows([
    { student_id: 1, student_name: 'Student A', roll_number: 'A1', year_level: 2, section: 'A', subject_id: 1, subject_name: 'Maths', conducted: 10, present: 4, absent: 6, late: 0, absence_streak: 3, recent_absences: 5 },
    { student_id: 2, student_name: 'Student B', roll_number: 'B1', year_level: 2, section: 'A', subject_id: 1, subject_name: 'Maths', conducted: 10, present: 9, absent: 1, late: 0 },
    { student_id: 3, student_name: 'Student C', roll_number: 'C1', year_level: 2, section: 'A', subject_id: 1, subject_name: 'Maths', conducted: 0, present: 0, absent: 0, late: 0 }
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].studentId, 1);
  assert.equal(rows[0].level, 'CRITICAL');
});

test('aggregates intervention plan and checklist metrics', () => {
  const metrics = summarizeInterventionMetrics([
    { id: 1, status: 'ACTIVE', due_date: '2026-12-28', action_items: [{ id: 1, completed: true }, { id: 2, completed: false }] },
    { id: 2, status: 'COMPLETED', due_date: '2026-12-20', action_items: [{ id: 1, completed: true }] }
  ]);
  assert.equal(metrics.total, 2);
  assert.equal(metrics.ACTIVE, 1);
  assert.equal(metrics.COMPLETED, 1);
  assert.equal(metrics.completedActions, 2);
  assert.equal(metrics.totalActions, 3);
});


test('classifies risk levels at every configured boundary', () => {
  assert.equal(classifyRisk(49.9, 10), 'CRITICAL');
  assert.equal(classifyRisk(50, 10), 'HIGH');
  assert.equal(classifyRisk(59.9, 10), 'HIGH');
  assert.equal(classifyRisk(60, 10), 'MEDIUM');
  assert.equal(classifyRisk(74.9, 10), 'MEDIUM');
  assert.equal(classifyRisk(75, 10), 'ON_TRACK');
  assert.equal(classifyRisk(100, 10), 'ON_TRACK');
});

test('calculates safe risk scores for invalid numeric inputs', () => {
  assert.equal(attendancePercentage('bad', 10), 0);
  assert.equal(attendancePercentage(10, 'bad'), 0);
  assert.equal(attendancePercentage(20, 10), 100);
  assert.equal(attendancePercentage(-2, 10), 0);
  assert.equal(calculateRiskScore({ percentage: 90, conducted: 10 }).score, 0);
});

test('risk factors are independently included only when their thresholds are met', () => {
  const mild = calculateRiskScore({ percentage: 70, conducted: 10, recentAbsences: 2 });
  assert.deepEqual(mild.factors, ['BELOW_TARGET']);
  const repeated = calculateRiskScore({ percentage: 58, conducted: 10, recentAbsences: 4 });
  assert.ok(repeated.factors.includes('SEVERE_ATTENDANCE_GAP'));
  assert.ok(repeated.factors.includes('RECENT_ABSENCE_PATTERN'));
  assert.equal(repeated.factors.includes('CONSECUTIVE_ABSENCES'), false);
});

test('session recovery estimate respects custom targets and already achieved targets', () => {
  assert.equal(sessionsToTarget(5, 10, 75), 10);
  assert.equal(sessionsToTarget(7, 10, 80), 5);
  assert.equal(sessionsToTarget(9, 10, 90), 0);
  assert.equal(sessionsToTarget(1, 10, 100), 0);
});

test('rejects invalid action item collections and duplicate names regardless of case', () => {
  assert.ok(normalizeActionItems(null).error);
  assert.ok(normalizeActionItems([{ title: 'Same task' }, { title: 'SAME TASK' }]).error);
  assert.ok(normalizeActionItems([{ title: 'Valid task', description: 'x'.repeat(301) }, { title: 'Another valid task' }]).error);
  assert.ok(normalizeActionItems([{ title: 'x'.repeat(121) }, { title: 'Another valid task' }]).error);
});

test('preserves action item order and stable ids across repeated progress changes', () => {
  const initial = normalizeActionItems([
    { title: 'Attend lectures' },
    { title: 'Review notes' },
    { title: 'Meet mentor' }
  ]).value;
  const first = normalizeProgress({ completed_item_ids: [2] }, initial, '2026-12-15T09:00:00.000Z').value;
  const second = normalizeProgress({ completed_item_ids: [1, 2] }, first.actionItems, '2026-12-16T09:00:00.000Z').value;
  assert.deepEqual(second.actionItems.map(item => item.id), [1, 2, 3]);
  assert.deepEqual(second.actionItems.map(item => item.title), ['Attend lectures', 'Review notes', 'Meet mentor']);
  assert.equal(second.actionItems[1].completedAt, '2026-12-15T09:00:00.000Z');
  assert.equal(second.progressPercentage, 67);
});

test('removing a completed action clears its completion timestamp', () => {
  const items = normalizeActionItems([{ title: 'Attend lectures' }, { title: 'Review notes' }]).value;
  const first = normalizeProgress({ completed_item_ids: [1] }, items, '2026-12-15T09:00:00.000Z').value;
  const second = normalizeProgress({ completed_item_ids: [] }, first.actionItems, '2026-12-16T09:00:00.000Z').value;
  assert.equal(second.actionItems[0].completed, false);
  assert.equal(second.actionItems[0].completedAt, null);
  assert.equal(second.progressPercentage, 0);
});

test('requires a completion outcome note and validates cancellation notes', () => {
  assert.ok(normalizePlanStatus({ status: 'COMPLETED' }).error);
  assert.ok(normalizePlanStatus({ status: 'COMPLETED', faculty_note: 'No' }).error);
  assert.equal(normalizePlanStatus({ status: 'COMPLETED', faculty_note: 'Student achieved target.' }).value.status, 'COMPLETED');
  assert.equal(normalizePlanStatus({ status: 'CANCELLED', faculty_note: 'Schedule changed.' }).value.status, 'CANCELLED');
});

test('maps optional subject and faculty details when the plan is overall', () => {
  const result = summarizePlan({
    id: '10', student_id: '13', student_name: 'Student Two', roll_number: 'CS013',
    year_level: 3, section: 'B', subject_id: null, subject_name: null,
    title: 'Overall attendance support', reason: 'Attendance needs improvement.',
    target_percentage: '85', due_date: '2026-12-29', status: 'ACTIVE',
    action_items: [{ id: 1, title: 'Attend classes', completed: false }, { id: 2, title: 'Meet mentor', completed: false }]
  });
  assert.equal(result.subjectId, null);
  assert.equal(result.subjectName, 'Overall attendance');
  assert.equal(result.progressPercentage, 0);
  assert.equal(result.totalCount, 2);
});

test('aggregates cancelled and active plans without changing checklist totals', () => {
  const metrics = summarizeInterventionMetrics([
    { id: 1, status: 'CANCELLED', due_date: '2026-12-28', action_items: [{ id: 1, completed: false }] },
    { id: 2, status: 'ACTIVE', due_date: '2099-12-28', action_items: [{ id: 1, completed: true }] }
  ]);
  assert.equal(metrics.total, 2);
  assert.equal(metrics.CANCELLED, 1);
  assert.equal(metrics.ACTIVE, 1);
  assert.equal(metrics.completedActions, 1);
  assert.equal(metrics.totalActions, 2);
});


test('rejects action item payloads with non-object entries', () => {
  assert.ok(normalizeActionItems([null, { title: 'Valid action' }]).error);
  assert.ok(normalizeActionItems(['Attend classes', { title: 'Meet mentor' }]).error);
  assert.ok(normalizeActionItems([{ title: 'Attend classes' }, { title: 'Meet mentor', description: 42 }]).error);
});

test('trims action item descriptions and keeps empty descriptions optional', () => {
  const result = normalizeActionItems([
    { title: '  Attend classes  ', description: '  Attend every scheduled lecture.  ' },
    { title: '  Meet faculty mentor  ' }
  ]);
  assert.equal(result.value[0].title, 'Attend classes');
  assert.equal(result.value[0].description, 'Attend every scheduled lecture.');
  assert.equal(result.value[1].description, '');
});

test('rejects invalid calendar dates and malformed current date during plan validation', () => {
  assert.ok(normalizeIntervention({ ...validBody(), due_date: '2026-02-29' }, '2026-02-01').error);
  assert.ok(normalizeIntervention(validBody(), 'today').error);
  assert.ok(normalizeIntervention({ ...validBody(), due_date: '2026-12-14T00:00:00Z' }, '2026-12-14').error);
});

test('rejects oversized plan reasons and titles', () => {
  assert.ok(normalizeIntervention({ ...validBody(), reason: 'r'.repeat(1001) }, '2026-12-14').error);
  assert.ok(normalizeIntervention({ ...validBody(), title: 't'.repeat(121) }, '2026-12-14').error);
});

test('rejects malformed completed item lists and duplicate identifiers', () => {
  const items = normalizeActionItems(validBody().action_items).value;
  assert.ok(normalizeProgress({}, items).error);
  assert.ok(normalizeProgress({ completed_item_ids: [1, 1] }, items).error);
  assert.ok(normalizeProgress({ completed_item_ids: [1, 'invalid'] }, items).error);
  assert.ok(normalizeProgress({ completed_item_ids: [0] }, items).error);
});

test('marks every action complete only when every known item is selected', () => {
  const items = normalizeActionItems(validBody().action_items).value;
  const result = normalizeProgress({ completed_item_ids: [1, 2, 3] }, items, '2026-12-18T10:00:00.000Z');
  assert.equal(result.value.progressPercentage, 100);
  assert.equal(result.value.completedCount, 3);
  assert.ok(result.value.actionItems.every(item => item.completed));
  assert.ok(result.value.actionItems.every(item => item.completedAt === '2026-12-18T10:00:00.000Z'));
});

test('does not count absent action lists as completed progress', () => {
  const result = summarizePlan({ id: 22, status: 'ACTIVE', action_items: null });
  assert.equal(result.completedCount, 0);
  assert.equal(result.totalCount, 0);
  assert.equal(result.progressPercentage, 0);
});

test('risk score never exceeds one hundred for severe attendance patterns', () => {
  const result = calculateRiskScore({ percentage: 0, conducted: 100, recentAbsences: 100 });
  assert.equal(result.score, 100);
  assert.equal(result.level, 'CRITICAL');
});

test('risk score is deterministic for identical attendance evidence', () => {
  const input = { percentage: 62.5, conducted: 16, recentAbsences: 4 };
  assert.deepEqual(calculateRiskScore(input), calculateRiskScore(input));
});

test('session recovery estimate returns zero for a full attendance record', () => {
  assert.equal(sessionsToTarget(10, 10), 0);
  assert.equal(sessionsToTarget(75, 100, 75), 0);
});

test('summarizes a mixed intervention register without losing completed action counts', () => {
  const result = summarizeInterventionMetrics([
    { id: 1, status: 'ACTIVE', due_date: '2099-01-01', action_items: [{ id: 1, completed: true }, { id: 2, completed: false }] },
    { id: 2, status: 'COMPLETED', due_date: '2026-01-01', action_items: [{ id: 1, completed: true }] },
    { id: 3, status: 'CANCELLED', due_date: '2026-01-01', action_items: [{ id: 1, completed: false }] }
  ]);
  assert.equal(result.total, 3);
  assert.equal(result.ACTIVE, 1);
  assert.equal(result.COMPLETED, 1);
  assert.equal(result.CANCELLED, 1);
  assert.equal(result.completedActions, 2);
  assert.equal(result.totalActions, 4);
});

test('sorts severe attendance risk ahead of moderate attendance risk', () => {
  const result = summarizeRiskRows([
    { student_id: 2, student_name: 'Moderate', roll_number: 'M2', year_level: 2, section: 'A', subject_id: 1, subject_name: 'Maths', conducted: 10, present: 6, absent: 4, late: 0, recent_absences: 0 },
    { student_id: 1, student_name: 'Critical', roll_number: 'C1', year_level: 2, section: 'A', subject_id: 1, subject_name: 'Maths', conducted: 10, present: 3, absent: 7, late: 0, recent_absences: 5 }
  ]);
  assert.equal(result[0].studentId, 1);
  assert.ok(result[0].score >= result[1].score);
});
