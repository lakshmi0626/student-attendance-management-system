const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeNotificationPayload,
  normalizeAnnouncementPayload,
  summarizeNotifications,
  buildLowAttendanceAlerts
} = require('../src/notifications-service');

test('validates notification and announcement payloads', () => {
  const note = normalizeNotificationPayload({
    user_id: 12,
    category: 'timetable',
    severity: 'warning',
    title: 'Room changed',
    message: 'DBMS moved to room CSE-202 for today.',
    action_url: '/timetable'
  });
  assert.equal(note.error, undefined);
  assert.equal(note.value.category, 'TIMETABLE');
  assert.equal(note.value.severity, 'WARNING');

  assert.ok(normalizeNotificationPayload({
    user_id: 12,
    title: 'Bad URL',
    message: 'External link should be rejected',
    action_url: 'https://evil.example.com'
  }).error);

  const ann = normalizeAnnouncementPayload({
    scope: 'CLASS',
    target_id: 3,
    severity: 'INFO',
    title: 'Lab Submission',
    message: 'Please bring your lab records to Friday afternoon session.'
  });
  assert.equal(ann.error, undefined);
  assert.equal(ann.value.targetId, 3);
});

test('summarizes notifications and deduplicates low-attendance alerts', () => {
  const summary = summarizeNotifications([
    { is_read: 0, severity: 'CRITICAL', category: 'ATTENDANCE_ALERT' },
    { is_read: 0, severity: 'INFO', category: 'ANNOUNCEMENT' },
    { is_read: 1, severity: 'WARNING', category: 'LEAVE_UPDATE' }
  ]);
  assert.equal(summary.total, 3);
  assert.equal(summary.unread, 2);
  assert.equal(summary.criticalUnread, 1);

  const alerts = buildLowAttendanceAlerts(
    [
      { user_id: 1, subject_id: 10, subject_name: 'DBMS', conducted: 10, present: 6 },
      { user_id: 2, subject_id: 10, subject_name: 'DBMS', conducted: 10, present: 7 },
      { user_id: 3, subject_id: 10, subject_name: 'DBMS', conducted: 10, present: 9 }
    ],
    new Set(['1:10']),
    75
  );

  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].userId, 2);
  assert.equal(alerts[0].severity, 'WARNING');
  assert.match(alerts[0].message, /2 upcoming consecutive sessions/);
});
