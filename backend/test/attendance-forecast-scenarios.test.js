const test = require('node:test');
const assert = require('node:assert/strict');
const { SCENARIO_PRESETS, compareForecastScenarios, summarizeScenarioOutcomes } = require('../src/attendance-forecast-scenarios');

const subjects = [
  { subject_id: 1, subject_name: 'Mathematics', conducted: 20, present: 13, absent: 7, late: 0 },
  { subject_id: 2, subject_name: 'Physics', conducted: 10, present: 9, absent: 1, late: 0 }
];

test('provides a small set of named and bounded scenario presets', () => {
  assert.equal(SCENARIO_PRESETS.length, 3);
  assert.equal(SCENARIO_PRESETS[0].id, 'all-attended');
  assert.equal(SCENARIO_PRESETS[1].plannedAbsent, 1);
});

test('compares scenarios against the same historical baseline', () => {
  const result = compareForecastScenarios(subjects);
  assert.equal(result.scenarioCount, 3);
  assert.equal(result.subjectCount, 2);
  assert.equal(result.baselinePercentage, 73.3);
  assert.equal(result.scenarios[0].overall.conducted, 40);
  assert.equal(result.scenarios[0].overall.present, 32);
});

test('chooses the scenario with the highest projected overall attendance', () => {
  const result = compareForecastScenarios(subjects);
  assert.equal(result.bestScenarioId, 'all-attended');
  assert.ok(result.scenarios[0].overall.percentage > result.scenarios[2].overall.percentage);
});

test('reports projected values separately for each subject', () => {
  const result = compareForecastScenarios(subjects);
  assert.equal(result.scenarios[0].subjects.length, 2);
  assert.equal(result.scenarios[0].subjects[0].subjectName, 'Mathematics');
  assert.equal(result.scenarios[0].subjects[1].subjectName, 'Physics');
});

test('summarizes improved, declined and unchanged outcomes', () => {
  const comparison = compareForecastScenarios(subjects);
  const summary = summarizeScenarioOutcomes(comparison);
  assert.equal(summary.total, 3);
  assert.ok(summary.improved > 0);
  assert.equal(summary.declined, 1);
  assert.equal(summary.bestScenarioId, comparison.bestScenarioId);
});

test('rejects invalid subject collections', () => {
  assert.match(compareForecastScenarios(null).error, /list/);
});

test('rejects empty scenario lists', () => {
  assert.match(compareForecastScenarios(subjects, []).error, /at least one/i);
});

test('rejects duplicate scenario identifiers', () => {
  const duplicate = [
    { id: 'same', plannedPresent: 1, plannedAbsent: 0 },
    { id: 'same', plannedPresent: 2, plannedAbsent: 0 }
  ];
  assert.match(compareForecastScenarios(subjects, duplicate).error, /unique/i);
});

test('rejects malformed scenario identifiers', () => {
  assert.match(compareForecastScenarios(subjects, [{ id: 'not allowed!', plannedPresent: 1, plannedAbsent: 0 }]).error, /identifier/i);
});

test('rejects invalid session counts inside custom scenarios', () => {
  assert.match(compareForecastScenarios(subjects, [{ id: 'bad', plannedPresent: -1, plannedAbsent: 0 }]).error, /whole number/i);
});

test('handles a student without any attendance history', () => {
  const result = compareForecastScenarios([]);
  assert.equal(result.baselinePercentage, 0);
  assert.equal(result.subjectCount, 0);
  assert.equal(result.scenarioCount, 3);
  assert.equal(result.bestScenarioId, 'all-attended');
});

test('does not mutate the attendance history used for scenario comparison', () => {
  const before = structuredClone(subjects);
  compareForecastScenarios(subjects);
  assert.deepEqual(subjects, before);
});

test('rejects malformed comparison data when summarizing outcomes', () => {
  assert.match(summarizeScenarioOutcomes(null).error, /valid scenario/i);
  assert.match(summarizeScenarioOutcomes({ scenarios: [] }).error, /at least one/i);
});

test('keeps comparison results deterministic for identical inputs', () => {
  assert.deepEqual(compareForecastScenarios(subjects), compareForecastScenarios(subjects));
});
