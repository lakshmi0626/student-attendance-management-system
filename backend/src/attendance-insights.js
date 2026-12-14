const TARGET_ATTENDANCE_PERCENT = 75;

function asCount(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function percentage(present, conducted) {
  return conducted ? Math.round((present / conducted) * 1000) / 10 : 0;
}

function classifyAttendance(value) {
  if (value < 60) return 'CRITICAL';
  if (value < TARGET_ATTENDANCE_PERCENT) return 'AT_RISK';
  return 'ON_TRACK';
}

function sessionsNeededForTarget(present, conducted, target = TARGET_ATTENDANCE_PERCENT) {
  if (!conducted || percentage(present, conducted) >= target) return 0;
  const fraction = target / 100;
  return Math.max(0, Math.ceil((fraction * conducted - present) / (1 - fraction)));
}

function countAbsenceStreak(records) {
  let streak = 0;
  for (const record of records) {
    if (record.status !== 'ABSENT') break;
    streak += 1;
  }
  return streak;
}

function buildAttendanceInsights(subjectRows = [], recentRows = [], trendRows = []) {
  const subjects = subjectRows.map(row => {
    const conducted = asCount(row.conducted);
    const present = asCount(row.present);
    const absent = asCount(row.absent);
    const late = asCount(row.late);
    const rate = percentage(present, conducted);
    const history = recentRows.filter(item => String(item.subject_id) === String(row.subject_id));
    const absenceStreak = countAbsenceStreak(history);
    return {
      subjectId: row.subject_id,
      subjectName: row.subject_name,
      conducted,
      present,
      absent,
      late,
      percentage: rate,
      status: classifyAttendance(rate),
      absenceStreak,
      sessionsNeededForTarget: sessionsNeededForTarget(present, conducted)
    };
  });

  const totals = subjects.reduce((result, subject) => ({
    conducted: result.conducted + subject.conducted,
    present: result.present + subject.present,
    absent: result.absent + subject.absent,
    late: result.late + subject.late
  }), { conducted: 0, present: 0, absent: 0, late: 0 });

  const overallPercentage = percentage(totals.present, totals.conducted);
  const monthlyTrend = trendRows.map(row => {
    const conducted = asCount(row.conducted);
    const present = asCount(row.present);
    return {
      month: row.month,
      conducted,
      present,
      absent: asCount(row.absent),
      late: asCount(row.late),
      percentage: percentage(present, conducted)
    };
  });

  return {
    targetPercentage: TARGET_ATTENDANCE_PERCENT,
    overall: {
      ...totals,
      percentage: overallPercentage,
      status: classifyAttendance(overallPercentage)
    },
    subjects: subjects.sort((a, b) => a.percentage - b.percentage || a.subjectName.localeCompare(b.subjectName)),
    monthlyTrend,
    alerts: subjects
      .filter(subject => subject.status !== 'ON_TRACK' || subject.absenceStreak >= 2)
      .map(subject => ({
        subjectId: subject.subjectId,
        subjectName: subject.subjectName,
        severity: subject.status,
        message: subject.absenceStreak >= 2
          ? `You have missed the last ${subject.absenceStreak} recorded sessions in ${subject.subjectName}.`
          : `Your attendance in ${subject.subjectName} is below the 75% target.`
      }))
  };
}

module.exports = {
  TARGET_ATTENDANCE_PERCENT,
  classifyAttendance,
  sessionsNeededForTarget,
  countAbsenceStreak,
  buildAttendanceInsights
};
