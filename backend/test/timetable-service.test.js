const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeTimetableSlot,
  detectSlotConflicts,
  buildWeeklyTimetable,
  timesOverlap,
  dateToDayCode
} = require('../src/timetable-service');

test('normalizes a valid timetable slot payload', () => {
  const result = normalizeTimetableSlot({
    class_id: 1,
    subject_id: 2,
    faculty_id: 3,
    day_of_week: 'mon',
    period_number: 2,
    start_time: '10:00',
    end_time: '10:50',
    room_code: 'CSE-101'
  });

  assert.equal(result.error, undefined);
  assert.deepEqual(result.value, {
    classId: 1,
    subjectId: 2,
    facultyId: 3,
    dayOfWeek: 'MON',
    periodNumber: 2,
    periodLabel: 'Period 2',
    startTime: '10:00:00',
    endTime: '10:50:00',
    roomCode: 'CSE-101',
    isActive: true
  });
});

test('rejects invalid timetable time ranges and out-of-bounds periods', () => {
  assert.ok(normalizeTimetableSlot({
    class_id: 1,
    subject_id: 2,
    faculty_id: 3,
    day_of_week: 'MON',
    period_number: 0,
    start_time: '09:00',
    end_time: '09:50',
    room_code: 'A1'
  }).error);

  assert.ok(normalizeTimetableSlot({
    class_id: 1,
    subject_id: 2,
    faculty_id: 3,
    day_of_week: 'MON',
    period_number: 1,
    start_time: '11:00',
    end_time: '10:30',
    room_code: 'A1'
  }).error);
});

test('detects class, faculty, and room conflicts accurately', () => {
  const existing = [
    {
      id: 10,
      class_id: 1,
      faculty_id: 4,
      day_of_week: 'TUE',
      period_number: 3,
      start_time: '11:00:00',
      end_time: '11:50:00',
      room_code: 'LAB-2',
      subject_name: 'Operating Systems',
      is_active: 1
    }
  ];

  const conflicts = detectSlotConflicts({
    classId: 1,
    facultyId: 4,
    dayOfWeek: 'TUE',
    periodNumber: 3,
    startTime: '11:15:00',
    endTime: '12:05:00',
    roomCode: 'lab-2'
  }, existing);

  assert.equal(conflicts.length, 3);
  assert.deepEqual(conflicts.map(c => c.type), [
    'CLASS_CONFLICT',
    'FACULTY_CONFLICT',
    'ROOM_CONFLICT'
  ]);

  assert.equal(detectSlotConflicts({
    classId: 1,
    facultyId: 4,
    dayOfWeek: 'TUE',
    periodNumber: 3,
    startTime: '11:00:00',
    endTime: '11:50:00',
    roomCode: 'LAB-2'
  }, existing, 10).length, 0);
});

test('builds weekly timetable matrix with summary metrics and today highlight', () => {
  const matrix = buildWeeklyTimetable([
    {
      id: 1,
      class_id: 1,
      subject_id: 10,
      faculty_id: 2,
      day_of_week: 'MON',
      period_number: 2,
      period_label: 'Period 2',
      start_time: '10:00:00',
      end_time: '11:00:00',
      room_code: 'C-201',
      subject_name: 'DBMS',
      year_level: 3,
      section: 'A',
      is_active: 1
    },
    {
      id: 2,
      class_id: 1,
      subject_id: 11,
      faculty_id: 3,
      day_of_week: 'MON',
      period_number: 1,
      period_label: 'Period 1',
      start_time: '09:00:00',
      end_time: '10:00:00',
      room_code: 'C-201',
      subject_name: 'OS',
      year_level: 3,
      section: 'A',
      is_active: 1
    }
  ], 'MON');

  assert.equal(matrix.todaySlots.length, 2);
  assert.equal(matrix.todaySlots[0].periodNumber, 1);
  assert.equal(matrix.summary.totalSlots, 2);
  assert.equal(matrix.summary.weeklyHours, 2);
  assert.equal(timesOverlap('09:00', '10:00', '10:00', '11:00'), false);
  assert.equal(dateToDayCode('2026-12-18'), 'FRI');
  assert.equal(dateToDayCode('2026-12-20'), null);
});
