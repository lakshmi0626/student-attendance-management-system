const TARGET_PERCENTAGE = 75;
const MAX_SCENARIO_SESSIONS = 50;

function boundedCount(value, label) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_SCENARIO_SESSIONS) {
    return { error: label + ' must be a whole number from 0 to ' + MAX_SCENARIO_SESSIONS + '.' };
  }
  return { value: parsed };
}

function attendanceRate(present, conducted) {
  const total = Math.max(0, Number(conducted) || 0);
  const attended = Math.max(0, Math.min(total, Number(present) || 0));
  return total ? Math.round((attended / total) * 1000) / 10 : 0;
}

function sessionsNeeded(present, conducted, target = TARGET_PERCENTAGE) {
  const total = Math.max(0, Number(conducted) || 0);
  const attended = Math.max(0, Math.min(total, Number(present) || 0));
  const goal = Number(target);
  if (!total || !Number.isFinite(goal) || goal <= 0 || goal >= 100) return 0;
  if (attendanceRate(attended, total) >= goal) return 0;
  return Math.max(0, Math.ceil((goal * total / 100 - attended) / (1 - goal / 100)));
}

function projectSubject(subject, plannedPresent, plannedAbsent, target = TARGET_PERCENTAGE) {
  const conducted = Math.max(0, Number(subject.conducted) || 0);
  const present = Math.max(0, Math.min(conducted, Number(subject.present) || 0));
  const absent = Math.max(0, Number(subject.absent) || 0);
  const late = Math.max(0, Number(subject.late) || 0);
  const projectedConducted = conducted + plannedPresent + plannedAbsent;
  const projectedPresent = present + plannedPresent;
  const actualRate = attendanceRate(present, conducted);
  const projectedRate = attendanceRate(projectedPresent, projectedConducted);
  return {
    subjectId: Number(subject.subject_id),
    subjectName: String(subject.subject_name || 'Unknown subject'),
    conducted,
    present,
    absent,
    late,
    actualPercentage: actualRate,
    plannedPresent,
    plannedAbsent,
    projectedConducted,
    projectedPresent,
    projectedPercentage: projectedRate,
    changePercentagePoints: Math.round((projectedRate - actualRate) * 10) / 10,
    sessionsNeededForTarget: sessionsNeeded(projectedPresent, projectedConducted, target),
    targetPercentage: target,
    status: projectedConducted === 0 ? 'NO_RECORDS' : projectedRate >= target ? 'ON_TRACK' : 'BELOW_TARGET'
  };
}

function buildAttendanceForecast(subjects, plannedPresent = 0, plannedAbsent = 0, target = TARGET_PERCENTAGE) {
  const presentResult = boundedCount(plannedPresent, 'Planned present sessions');
  if (presentResult.error) return presentResult;
  const absentResult = boundedCount(plannedAbsent, 'Planned absent sessions');
  if (absentResult.error) return absentResult;
  if (!Array.isArray(subjects)) return { error: 'Attendance subjects must be a list.' };
  const rows = subjects.map(subject => projectSubject(subject, presentResult.value, absentResult.value, target));
  const totals = rows.reduce((sum, row) => ({
    conducted: sum.conducted + row.conducted,
    present: sum.present + row.present,
    absent: sum.absent + row.absent,
    late: sum.late + row.late,
    projectedConducted: sum.projectedConducted + row.projectedConducted,
    projectedPresent: sum.projectedPresent + row.projectedPresent
  }), { conducted: 0, present: 0, absent: 0, late: 0, projectedConducted: 0, projectedPresent: 0 });
  return {
    targetPercentage: target,
    scenario: { plannedPresent: presentResult.value, plannedAbsent: absentResult.value },
    totals: {
      ...totals,
      actualPercentage: attendanceRate(totals.present, totals.conducted),
      projectedPercentage: attendanceRate(totals.projectedPresent, totals.projectedConducted),
      sessionsNeededForTarget: sessionsNeeded(totals.projectedPresent, totals.projectedConducted, target)
    },
    subjects: rows
  };
}

module.exports = { TARGET_PERCENTAGE, MAX_SCENARIO_SESSIONS, boundedCount, attendanceRate, sessionsNeeded, projectSubject, buildAttendanceForecast };
