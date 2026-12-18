const test = require('node:test');
const assert = require('node:assert/strict');
const {
  classifyBaseEligibility,
  evaluateSubjectEligibility,
  normalizeEligibilityOverride,
  summarizeEligibilityReport
} = require('../src/exam-eligibility');

test('classifies base exam eligibility thresholds accurately', () => {
  assert.equal(classifyBaseEligibility(0, 0), 'NO_RECORDS');
  assert.equal(classifyBaseEligibility(75, 20), 'ELIGIBLE');
  assert.equal(classifyBaseEligibility(70, 20), 'CONDONATION_REQUIRED');
  assert.equal(classifyBaseEligibility(65, 20), 'CONDONATION_REQUIRED');
  assert.equal(classifyBaseEligibility(64.9, 20), 'DETAINED');
});

test('evaluates eligibility with admin overrides and calculates sessions needed', () => {
  const detained = evaluateSubjectEligibility({
    student_id: 1,
    subject_id: 2,
    subject_name: 'DBMS',
    conducted: 20,
    present: 12,
    absent: 8,
    late: 0
  });
  assert.equal(detained.percentage, 60);
  assert.equal(detained.effectiveStatus, 'DETAINED');
  assert.equal(detained.hallTicketAllowed, false);
  assert.equal(detained.sessionsToEligible, 12);
  assert.equal(detained.sessionsToCondonation, 3);

  const condoned = evaluateSubjectEligibility({
    student_id: 1,
    subject_id: 2,
    subject_name: 'DBMS',
    conducted: 20,
    present: 14,
    absent: 6,
    late: 0,
    override_decision: 'CONDONED',
    override_reason: 'Approved medical certificate'
  });
  assert.equal(condoned.baseStatus, 'CONDONATION_REQUIRED');
  assert.equal(condoned.effectiveStatus, 'CONDONED');
  assert.equal(condoned.hallTicketAllowed, true);

  const summary = summarizeEligibilityReport([detained, condoned]);
  assert.equal(summary.total, 2);
  assert.equal(summary.detained, 1);
  assert.equal(summary.condoned, 1);
  assert.equal(summary.hallTicketAllowed, 1);
});

test('validates exam eligibility override payloads', () => {
  const valid = normalizeEligibilityOverride({
    student_id: 5,
    subject_id: 9,
    academic_year: '2026-2027',
    decision: 'provisional',
    reason: 'Pending medical board verification.'
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.value.decision, 'PROVISIONAL');

  assert.ok(normalizeEligibilityOverride({
    student_id: 5,
    subject_id: 9,
    academic_year: '2026',
    decision: 'CONDONED',
    reason: 'Valid reason here'
  }).error);
});
