const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeAcademicEvent,
  calculateWorkingDaysSummary,
  buildMonthCalendarGrid
} = require('../src/academic-calendar');

test('normalizes valid academic events and rejects reversed date ranges', () => {
  const ok = normalizeAcademicEvent({
    title: 'Midterm Exams',
    event_type: 'exam',
    start_date: '2026-12-21',
    end_date: '2026-12-24',
    description: 'Semester 5 internal assessments'
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.value.eventType, 'EXAM');
  assert.equal(ok.value.affectsAttendance, false);

  const bad = normalizeAcademicEvent({
    title: 'Bad Range',
    event_type: 'HOLIDAY',
    start_date: '2026-12-25',
    end_date: '2026-12-20'
  });
  assert.ok(bad.error);
});

test('calculates working days accounting for holidays and working Saturdays', () => {
  const events = [
    {
      id: 1,
      title: 'Winter Holiday',
      event_type: 'HOLIDAY',
      start_date: '2026-12-25',
      end_date: '2026-12-25',
      affects_attendance: 1
    },
    {
      id: 2,
      title: 'Makeup Saturday',
      event_type: 'WORKING_SATURDAY',
      start_date: '2026-12-26',
      end_date: '2026-12-26',
      affects_attendance: 1
    }
  ];

  // Mon 2026-12-21 .. Sun 2026-12-27 (7 days)
  // Mon-Thu = 4 working, Fri 25 = holiday, Sat 26 = working saturday, Sun 27 = weekend => 5 working days
  const summary = calculateWorkingDaysSummary('2026-12-21', '2026-12-27', events);
  assert.equal(summary.error, undefined);
  assert.equal(summary.value.totalCalendarDays, 7);
  assert.equal(summary.value.workingDays, 5);
  assert.equal(summary.value.holidayDays, 1);
  assert.equal(summary.value.weekendDays, 1);
  assert.equal(summary.value.workingSaturdays, 1);
});

test('builds month calendar grid with attached events', () => {
  const grid = buildMonthCalendarGrid('2026-12', [
    {
      id: 5,
      title: 'Christmas',
      event_type: 'HOLIDAY',
      start_date: '2026-12-25',
      end_date: '2026-12-25',
      affects_attendance: 1
    }
  ]);

  assert.equal(grid.error, undefined);
  assert.equal(grid.value.days.length, 31);
  const dec25 = grid.value.days.find(d => d.date === '2026-12-25');
  assert.equal(dec25.isHoliday, true);
  assert.equal(dec25.events.length, 1);
});
