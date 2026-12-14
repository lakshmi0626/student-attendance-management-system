const { buildAttendanceForecast } = require('./attendance-forecast');

const SCENARIO_PRESETS = Object.freeze([
  Object.freeze({ id: 'all-attended', label: 'Attend every session', plannedPresent: 5, plannedAbsent: 0, description: 'A scenario where all five upcoming sessions are attended.' }),
  Object.freeze({ id: 'one-missed', label: 'Miss one session', plannedPresent: 4, plannedAbsent: 1, description: 'A scenario where four sessions are attended and one is missed.' }),
  Object.freeze({ id: 'two-missed', label: 'Miss two sessions', plannedPresent: 3, plannedAbsent: 2, description: 'A scenario where three sessions are attended and two are missed.' })
]);

function percentage(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
}

function compareForecastScenarios(subjects, presets = SCENARIO_PRESETS) {
  if (!Array.isArray(subjects)) return { error: 'Attendance subjects must be a list.' };
  if (!Array.isArray(presets) || presets.length === 0) return { error: 'At least one scenario is required.' };
  const seen = new Set();
  const scenarios = [];
  for (const preset of presets) {
    if (!preset || typeof preset.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(preset.id)) {
      return { error: 'Every scenario needs a valid unique identifier.' };
    }
    if (seen.has(preset.id)) return { error: 'Scenario identifiers must be unique.' };
    seen.add(preset.id);
    const result = buildAttendanceForecast(subjects, preset.plannedPresent, preset.plannedAbsent);
    if (result.error) return result;
    scenarios.push({
      id: preset.id,
      label: String(preset.label || preset.id).slice(0, 80),
      description: String(preset.description || '').slice(0, 240),
      plannedPresent: result.scenario.plannedPresent,
      plannedAbsent: result.scenario.plannedAbsent,
      overall: {
        conducted: result.totals.projectedConducted,
        present: result.totals.projectedPresent,
        percentage: result.totals.projectedPercentage,
        changePercentagePoints: percentage(result.totals.projectedPercentage - result.totals.actualPercentage),
        sessionsNeededForTarget: result.totals.sessionsNeededForTarget
      },
      subjects: result.subjects.map(subject => ({
        subjectId: subject.subjectId,
        subjectName: subject.subjectName,
        projectedPercentage: subject.projectedPercentage,
        changePercentagePoints: subject.changePercentagePoints,
        sessionsNeededForTarget: subject.sessionsNeededForTarget,
        status: subject.status
      }))
    });
  }
  const best = scenarios.reduce((current, scenario) =>
    scenario.overall.percentage > current.overall.percentage ? scenario : current
  );
  const baseline = buildAttendanceForecast(subjects, 0, 0);
  return {
    baselinePercentage: baseline.totals.actualPercentage,
    targetPercentage: baseline.targetPercentage,
    scenarioCount: scenarios.length,
    subjectCount: subjects.length,
    bestScenarioId: best.id,
    scenarios
  };
}

function summarizeScenarioOutcomes(comparison) {
  if (!comparison || comparison.error || !Array.isArray(comparison.scenarios)) {
    return { error: 'A valid scenario comparison is required.' };
  }
  const total = comparison.scenarios.length;
  if (!total) return { error: 'At least one scenario is required.' };
  const improved = comparison.scenarios.filter(x => x.overall.changePercentagePoints > 0).length;
  const declined = comparison.scenarios.filter(x => x.overall.changePercentagePoints < 0).length;
  const unchanged = total - improved - declined;
  return {
    total,
    improved,
    declined,
    unchanged,
    bestScenarioId: comparison.bestScenarioId,
    targetPercentage: comparison.targetPercentage
  };
}

module.exports = { SCENARIO_PRESETS, compareForecastScenarios, summarizeScenarioOutcomes };
