const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateStudentStreaks,
  buildClassConsistencyLeaderboard
} = require('../src/attendance-streaks');

test('computes current streak, best streak, punctuality, and badge progress', () => {
  const records = [
    { id: 1, session_date: '2026-12-01', status: 'PRESENT' },
    { id: 2, session_date: '2026-12-02', status: 'PRESENT' },
    { id: 3, session_date: '2026-12-03', status: 'PRESENT' },
    { id: 4, session_date: '2026-12-04', status: 'PRESENT' },
    { id: 5, session_date: '2026-12-05', status: 'PRESENT' },
    { id: 6, session_date: '2026-12-06', status: 'ABSENT' },
    { id: 7, session_date: '2026-12-07', status: 'PRESENT' },
    { id: 8, session_date: '2026-12-08', status: 'PRESENT' }
  ];

  const result = calculateStudentStreaks(records);
  assert.equal(result.summary.bestStreak, 5);
  assert.equal(result.summary.currentStreak, 2);
  assert.equal(result.summary.punctualityRate, 100);
  const streak5 = result.badges.find(b => b.id === 'STREAK_5');
  assert.equal(streak5.unlocked, true);
});

test('ranks class consistency leaderboard by current streak and percentage', () => {
  const leaderboard = buildClassConsistencyLeaderboard([
    { student_id: 1, student_name: 'Aarav', roll_number: 'R1', session_date: '2026-12-01', status: 'ABSENT' },
    { student_id: 2, student_name: 'Diya', roll_number: 'R2', session_date: '2026-12-01', status: 'PRESENT' },
    { student_id: 2, student_name: 'Diya', roll_number: 'R2', session_date: '2026-12-02', status: 'PRESENT' }
  ]);

  assert.equal(leaderboard[0].studentName, 'Diya');
  assert.equal(leaderboard[0].currentStreak, 2);
  assert.equal(leaderboard[1].studentName, 'Aarav');
});
