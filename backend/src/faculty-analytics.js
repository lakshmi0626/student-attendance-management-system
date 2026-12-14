function toNumber(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

function calculateRate(present, total) {
  return total ? Math.round((present / total) * 1000) / 10 : 0;
}

function buildFacultyAnalytics(rows = [], recentSessions = []) {
  const subjects = rows.map(row => {
    const totalRecords = toNumber(row.total_records);
    const present = toNumber(row.present);
    const absent = toNumber(row.absent);
    const late = toNumber(row.late);
    return {
      assignmentId: row.assignment_id,
      subjectId: row.subject_id,
      subjectName: row.subject_name,
      className: `Year ${row.year_level} · ${row.section}`,
      sessionsConducted: toNumber(row.sessions_conducted),
      totalRecords,
      present,
      absent,
      late,
      attendanceRate: calculateRate(present, totalRecords),
      latestSessionDate: row.latest_session_date || null
    };
  });

  const totals = subjects.reduce((result, subject) => ({
    sessionsConducted: result.sessionsConducted + subject.sessionsConducted,
    totalRecords: result.totalRecords + subject.totalRecords,
    present: result.present + subject.present,
    absent: result.absent + subject.absent,
    late: result.late + subject.late
  }), { sessionsConducted: 0, totalRecords: 0, present: 0, absent: 0, late: 0 });

  return {
    totals: {
      ...totals,
      attendanceRate: calculateRate(totals.present, totals.totalRecords),
      subjectsTracked: subjects.length
    },
    subjects: subjects.sort((left, right) =>
      left.attendanceRate - right.attendanceRate ||
      left.subjectName.localeCompare(right.subjectName)
    ),
    recentSessions: recentSessions.map(row => ({
      sessionId: row.session_id,
      subjectName: row.subject_name,
      className: `Year ${row.year_level} · ${row.section}`,
      sessionDate: row.session_date,
      periodLabel: row.period_label,
      totalStudents: toNumber(row.total_students),
      present: toNumber(row.present_count),
      absent: toNumber(row.absent_count),
      late: toNumber(row.late_count)
    }))
  };
}

module.exports = { calculateRate, buildFacultyAnalytics };
