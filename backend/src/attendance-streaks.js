/**
 * Student attendance streaks, punctuality metrics, and milestone badges.
 */

const BADGE_DEFINITIONS = Object.freeze([
  { id: 'FIRST_STEP', title: 'First Check-In', desc: 'Attended at least 1 recorded session', target: 1, metric: 'presentTotal' },
  { id: 'STREAK_5', title: '5-Session Streak', desc: '5 consecutive present sessions', target: 5, metric: 'bestStreak' },
  { id: 'STREAK_15', title: '15-Session Streak', desc: '15 consecutive present sessions', target: 15, metric: 'bestStreak' },
  { id: 'PUNCTUAL_90', title: 'Punctuality Star', desc: '90%+ on-time arrival among attended sessions', target: 90, metric: 'punctualityRate' },
  { id: 'EXCELLENCE_85', title: '85%+ Attendance Club', desc: 'Maintain 85% or higher overall attendance', target: 85, metric: 'overallPercentage' },
  { id: 'ZERO_ABSENCE_10', title: 'Iron Discipline', desc: 'At least 10 sessions with zero absences', target: 10, metric: 'zeroAbsencePresent' }
]);

/**
 * Compute current streak, longest streak, punctuality, and badge progress from chronological records.
 * Expects records sorted oldest -> newest (or will sort by session_date ASC, session_id ASC).
 */
function calculateStudentStreaks(records = []) {
  const ordered = [...records].sort((a, b) => {
    const dA = String(a.session_date || '');
    const dB = String(b.session_date || '');
    if (dA !== dB) return dA.localeCompare(dB);
    return Number(a.session_id || a.id || 0) - Number(b.session_id || b.id || 0);
  });

  let currentStreak = 0;
  let bestStreak = 0;
  let presentTotal = 0;
  let absentTotal = 0;
  let lateTotal = 0;

  for (const rec of ordered) {
    const status = String(rec.status || '').toUpperCase();
    if (status === 'PRESENT') {
      currentStreak += 1;
      presentTotal += 1;
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else if (status === 'LATE') {
      lateTotal += 1;
      currentStreak = 0;
    } else if (status === 'ABSENT') {
      absentTotal += 1;
      currentStreak = 0;
    }
  }

  const totalSessions = presentTotal + absentTotal + lateTotal;
  const overallPercentage = totalSessions
    ? Math.round((presentTotal / totalSessions) * 1000) / 10
    : 0;
  const attendedTotal = presentTotal + lateTotal;
  const punctualityRate = attendedTotal
    ? Math.round((presentTotal / attendedTotal) * 1000) / 10
    : 0;

  const metrics = {
    presentTotal,
    bestStreak,
    currentStreak,
    punctualityRate,
    overallPercentage,
    zeroAbsencePresent: absentTotal === 0 ? presentTotal : 0
  };

  const badges = BADGE_DEFINITIONS.map(def => {
    const currentValue = metrics[def.metric] || 0;
    const unlocked = currentValue >= def.target;
    const progress = Math.min(100, Math.round((currentValue / def.target) * 100));
    return {
      id: def.id,
      title: def.title,
      description: def.desc,
      target: def.target,
      currentValue,
      progressPercentage: progress,
      unlocked
    };
  });

  return {
    summary: {
      totalSessions,
      presentTotal,
      absentTotal,
      lateTotal,
      overallPercentage,
      punctualityRate,
      currentStreak,
      bestStreak,
      unlockedBadges: badges.filter(b => b.unlocked).length,
      totalBadges: badges.length
    },
    badges
  };
}

/**
 * Group class attendance rows by student to highlight top streaks for faculty.
 */
function buildClassConsistencyLeaderboard(studentRows = []) {
  const byStudent = new Map();
  for (const row of studentRows) {
    const id = Number(row.student_id);
    if (!byStudent.has(id)) {
      byStudent.set(id, {
        studentId: id,
        studentName: row.student_name,
        rollNumber: row.roll_number,
        records: []
      });
    }
    byStudent.get(id).records.push(row);
  }

  const leaderboard = [];
  for (const entry of byStudent.values()) {
    const stats = calculateStudentStreaks(entry.records);
    leaderboard.push({
      studentId: entry.studentId,
      studentName: entry.studentName,
      rollNumber: entry.rollNumber,
      ...stats.summary
    });
  }

  leaderboard.sort(
    (a, b) =>
      b.currentStreak - a.currentStreak ||
      b.overallPercentage - a.overallPercentage ||
      a.studentName.localeCompare(b.studentName)
  );

  return leaderboard;
}

module.exports = {
  BADGE_DEFINITIONS,
  calculateStudentStreaks,
  buildClassConsistencyLeaderboard
};
