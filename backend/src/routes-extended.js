const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('./db');
const { auth, allow, validatePositiveIntParam, asyncHandler } = require('./middleware');
const {
  DAYS_OF_WEEK,
  normalizeTimetableSlot,
  detectSlotConflicts,
  formatTimetableSlot,
  buildWeeklyTimetable
} = require('./timetable-service');
const {
  EVENT_TYPES,
  isValidMonth,
  normalizeAcademicEvent,
  formatAcademicEvent,
  calculateWorkingDaysSummary,
  buildMonthCalendarGrid
} = require('./academic-calendar');
const {
  normalizeAnnouncementPayload,
  formatNotification,
  summarizeNotifications,
  buildLowAttendanceAlerts
} = require('./notifications-service');
const {
  buildAuditEntry,
  normalizeAuditFilter,
  formatAuditLog,
  summarizeAuditLogs,
  auditLogsToCsv
} = require('./audit-service');
const {
  evaluateSubjectEligibility,
  normalizeEligibilityOverride,
  summarizeEligibilityReport
} = require('./exam-eligibility');
const {
  validateStudentImportCsv,
  generateStudentCsvTemplate
} = require('./bulk-import');

async function recordAudit(executor, req, details) {
  try {
    const entry = buildAuditEntry({
      actorUserId: req.user?.id || null,
      actorRole: req.user?.role || 'SYSTEM',
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || null,
      ...details
    });
    await executor.query(
      `INSERT INTO audit_logs
       (actor_user_id, actor_role, action, entity_type, entity_id, summary, metadata_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.actorUserId,
        entry.actorRole,
        entry.action,
        entry.entityType,
        entry.entityId,
        entry.summary,
        entry.metadataJson,
        entry.ipAddress
      ]
    );
  } catch (err) {
    console.error('Audit log write skipped:', err.message);
  }
}

/* -------------------------------------------------------------------------- */
/* Timetable & Schedule Management                                            */
/* -------------------------------------------------------------------------- */

const TIMETABLE_SELECT = `
  SELECT ts.id, ts.class_id, ts.subject_id, ts.faculty_id,
         ts.day_of_week, ts.period_number, ts.period_label,
         ts.start_time, ts.end_time, ts.room_code, ts.is_active,
         c.year_level, c.section, d.name department_name,
         sub.code subject_code, sub.name subject_name,
         u.name faculty_name
  FROM timetable_slots ts
  JOIN classes c ON c.id = ts.class_id
  JOIN departments d ON d.id = c.department_id
  JOIN subjects sub ON sub.id = ts.subject_id
  JOIN faculty f ON f.id = ts.faculty_id
  JOIN users u ON u.id = f.user_id
`;

router.get('/admin/timetable', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const clauses = ['1=1'];
  const params = [];
  if (req.query.classId) {
    clauses.push('ts.class_id = ?');
    params.push(Number(req.query.classId));
  }
  if (req.query.facultyId) {
    clauses.push('ts.faculty_id = ?');
    params.push(Number(req.query.facultyId));
  }
  if (req.query.dayOfWeek) {
    const day = String(req.query.dayOfWeek).trim().toUpperCase();
    if (!DAYS_OF_WEEK.includes(day)) {
      return res.status(400).json({ message: `dayOfWeek must be one of: ${DAYS_OF_WEEK.join(', ')}.` });
    }
    clauses.push('ts.day_of_week = ?');
    params.push(day);
  }
  const [rows] = await db.query(
    `${TIMETABLE_SELECT} WHERE ${clauses.join(' AND ')} ORDER BY FIELD(ts.day_of_week,'MON','TUE','WED','THU','FRI','SAT'), ts.period_number`,
    params
  );
  res.json(buildWeeklyTimetable(rows));
}));

router.post('/admin/timetable', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const parsed = normalizeTimetableSlot(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const slot = parsed.value;

  const [existing] = await db.query(
    `SELECT ts.*, sub.name subject_name
     FROM timetable_slots ts
     JOIN subjects sub ON sub.id = ts.subject_id
     WHERE ts.day_of_week = ? AND ts.is_active = 1`,
    [slot.dayOfWeek]
  );
  const conflicts = detectSlotConflicts(slot, existing);
  if (conflicts.length > 0) {
    return res.status(409).json({ message: conflicts[0].message, conflicts });
  }

  const [created] = await db.query(
    `INSERT INTO timetable_slots
     (class_id, subject_id, faculty_id, day_of_week, period_number, period_label, start_time, end_time, room_code, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slot.classId,
      slot.subjectId,
      slot.facultyId,
      slot.dayOfWeek,
      slot.periodNumber,
      slot.periodLabel,
      slot.startTime,
      slot.endTime,
      slot.roomCode,
      slot.isActive ? 1 : 0
    ]
  );

  await recordAudit(db, req, {
    action: 'TIMETABLE_SLOT_CREATED',
    entityType: 'TIMETABLE_SLOT',
    entityId: created.insertId,
    summary: `Scheduled ${slot.dayOfWeek} Period ${slot.periodNumber} in room ${slot.roomCode}`,
    metadata: slot
  });

  res.status(201).json({ id: created.insertId, message: 'Timetable slot created successfully.' });
}));

router.put('/admin/timetable/:id', auth, allow('ADMIN'), validatePositiveIntParam('id'), asyncHandler(async (req, res) => {
  const slotId = Number(req.params.id);
  const parsed = normalizeTimetableSlot(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const slot = parsed.value;

  const [existing] = await db.query(
    `SELECT ts.*, sub.name subject_name
     FROM timetable_slots ts
     JOIN subjects sub ON sub.id = ts.subject_id
     WHERE ts.day_of_week = ? AND ts.is_active = 1`,
    [slot.dayOfWeek]
  );
  const conflicts = detectSlotConflicts(slot, existing, slotId);
  if (conflicts.length > 0) {
    return res.status(409).json({ message: conflicts[0].message, conflicts });
  }

  const [result] = await db.query(
    `UPDATE timetable_slots
     SET class_id=?, subject_id=?, faculty_id=?, day_of_week=?, period_number=?, period_label=?, start_time=?, end_time=?, room_code=?, is_active=?
     WHERE id=?`,
    [
      slot.classId,
      slot.subjectId,
      slot.facultyId,
      slot.dayOfWeek,
      slot.periodNumber,
      slot.periodLabel,
      slot.startTime,
      slot.endTime,
      slot.roomCode,
      slot.isActive ? 1 : 0,
      slotId
    ]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Timetable slot not found.' });

  await recordAudit(db, req, {
    action: 'TIMETABLE_SLOT_UPDATED',
    entityType: 'TIMETABLE_SLOT',
    entityId: slotId,
    summary: `Updated timetable slot #${slotId} (${slot.dayOfWeek} Period ${slot.periodNumber})`,
    metadata: slot
  });

  res.json({ id: slotId, message: 'Timetable slot updated successfully.' });
}));

router.delete('/admin/timetable/:id', auth, allow('ADMIN'), validatePositiveIntParam('id'), asyncHandler(async (req, res) => {
  const slotId = Number(req.params.id);
  const [result] = await db.query('DELETE FROM timetable_slots WHERE id = ?', [slotId]);
  if (!result.affectedRows) return res.status(404).json({ message: 'Timetable slot not found.' });

  await recordAudit(db, req, {
    action: 'TIMETABLE_SLOT_DELETED',
    entityType: 'TIMETABLE_SLOT',
    entityId: slotId,
    summary: `Deleted timetable slot #${slotId}`
  });

  res.json({ message: 'Timetable slot deleted.' });
}));

router.get('/faculty/timetable', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `${TIMETABLE_SELECT}
     WHERE f.user_id = ? AND ts.is_active = 1
     ORDER BY FIELD(ts.day_of_week,'MON','TUE','WED','THU','FRI','SAT'), ts.period_number`,
    [req.user.id]
  );
  res.json(buildWeeklyTimetable(rows));
}));

router.get('/student/timetable', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `${TIMETABLE_SELECT}
     JOIN students st ON st.class_id = ts.class_id
     WHERE st.user_id = ? AND ts.is_active = 1
     ORDER BY FIELD(ts.day_of_week,'MON','TUE','WED','THU','FRI','SAT'), ts.period_number`,
    [req.user.id]
  );
  res.json(buildWeeklyTimetable(rows));
}));

/* -------------------------------------------------------------------------- */
/* Academic Calendar & Working Days                                           */
/* -------------------------------------------------------------------------- */

router.get('/calendar/events', auth, asyncHandler(async (req, res) => {
  const month = req.query.month ? String(req.query.month).trim() : new Date().toISOString().slice(0, 7);
  if (!isValidMonth(month)) {
    return res.status(400).json({ message: 'Month must use YYYY-MM format.' });
  }
  const type = req.query.type ? String(req.query.type).trim().toUpperCase() : '';
  if (type && !EVENT_TYPES.includes(type)) {
    return res.status(400).json({ message: `Event type must be one of: ${EVENT_TYPES.join(', ')}.` });
  }

  const params = [month, month];
  const clauses = ["ae.start_date <= LAST_DAY(CONCAT(?,'-01'))", "ae.end_date >= CONCAT(?,'-01')"];
  if (type) {
    clauses.push('ae.event_type = ?');
    params.push(type);
  }
  if (req.query.departmentId) {
    clauses.push('(ae.department_id IS NULL OR ae.department_id = ?)');
    params.push(Number(req.query.departmentId));
  }

  const [rows] = await db.query(
    `SELECT ae.*, d.name department_name, u.name created_by_name
     FROM academic_events ae
     LEFT JOIN departments d ON d.id = ae.department_id
     LEFT JOIN users u ON u.id = ae.created_by
     WHERE ${clauses.join(' AND ')}
     ORDER BY ae.start_date ASC, ae.id ASC`,
    params
  );

  const grid = buildMonthCalendarGrid(month, rows);
  if (grid.error) return res.status(400).json({ message: grid.error });
  res.json(grid.value);
}));

router.get('/calendar/working-days', auth, asyncHandler(async (req, res) => {
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  const params = [to, from];
  let deptClause = '';
  if (req.query.departmentId) {
    deptClause = ' AND (department_id IS NULL OR department_id = ?)';
    params.push(Number(req.query.departmentId));
  }

  const [events] = await db.query(
    `SELECT * FROM academic_events
     WHERE start_date <= ? AND end_date >= ?${deptClause}`,
    params
  );

  const summary = calculateWorkingDaysSummary(from, to, events);
  if (summary.error) return res.status(400).json({ message: summary.error });
  res.json(summary.value);
}));

router.post('/admin/calendar/events', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const parsed = normalizeAcademicEvent(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const ev = parsed.value;

  const [created] = await db.query(
    `INSERT INTO academic_events
     (title, event_type, start_date, end_date, department_id, affects_attendance, description, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ev.title,
      ev.eventType,
      ev.startDate,
      ev.endDate,
      ev.departmentId,
      ev.affectsAttendance ? 1 : 0,
      ev.description,
      req.user.id
    ]
  );

  await recordAudit(db, req, {
    action: 'CALENDAR_EVENT_CREATED',
    entityType: 'ACADEMIC_EVENT',
    entityId: created.insertId,
    summary: `Added ${ev.eventType} "${ev.title}" (${ev.startDate} to ${ev.endDate})`,
    metadata: ev
  });

  res.status(201).json({ id: created.insertId, message: 'Academic calendar event added.' });
}));

router.delete('/admin/calendar/events/:id', auth, allow('ADMIN'), validatePositiveIntParam('id'), asyncHandler(async (req, res) => {
  const eventId = Number(req.params.id);
  const [result] = await db.query('DELETE FROM academic_events WHERE id = ?', [eventId]);
  if (!result.affectedRows) return res.status(404).json({ message: 'Calendar event not found.' });

  await recordAudit(db, req, {
    action: 'CALENDAR_EVENT_DELETED',
    entityType: 'ACADEMIC_EVENT',
    entityId: eventId,
    summary: `Removed academic calendar event #${eventId}`
  });

  res.json({ message: 'Academic calendar event removed.' });
}));

/* -------------------------------------------------------------------------- */
/* Notifications & Broadcast Announcements                                    */
/* -------------------------------------------------------------------------- */

router.get('/notifications', auth, asyncHandler(async (req, res) => {
  const unreadOnly = String(req.query.unreadOnly || '').toLowerCase() === 'true';
  const category = req.query.category ? String(req.query.category).trim().toUpperCase() : '';
  const params = [req.user.id];
  const clauses = ['n.user_id = ?'];
  if (unreadOnly) {
    clauses.push('n.is_read = 0');
  }
  if (category) {
    clauses.push('n.category = ?');
    params.push(category);
  }

  const [rows] = await db.query(
    `SELECT n.*, creator.name created_by_name
     FROM notifications n
     LEFT JOIN users creator ON creator.id = n.created_by
     WHERE ${clauses.join(' AND ')}
     ORDER BY n.is_read ASC, n.created_at DESC, n.id DESC
     LIMIT 100`,
    params
  );

  const [allForSummary] = await db.query(
    'SELECT is_read, severity, category FROM notifications WHERE user_id = ?',
    [req.user.id]
  );

  res.json({
    summary: summarizeNotifications(allForSummary),
    notifications: rows.map(formatNotification)
  });
}));

router.patch('/notifications/read-all', auth, asyncHandler(async (req, res) => {
  const [result] = await db.query(
    'UPDATE notifications SET is_read = 1, read_at = CURRENT_TIMESTAMP WHERE user_id = ? AND is_read = 0',
    [req.user.id]
  );
  res.json({ updatedCount: result.affectedRows, message: 'All notifications marked as read.' });
}));

router.patch('/notifications/:id/read', auth, validatePositiveIntParam('id'), asyncHandler(async (req, res) => {
  const [result] = await db.query(
    'UPDATE notifications SET is_read = 1, read_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
    [Number(req.params.id), req.user.id]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Notification not found.' });
  res.json({ message: 'Notification marked as read.' });
}));

router.delete('/notifications/:id', auth, validatePositiveIntParam('id'), asyncHandler(async (req, res) => {
  const [result] = await db.query(
    'DELETE FROM notifications WHERE id = ? AND user_id = ?',
    [Number(req.params.id), req.user.id]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Notification not found.' });
  res.json({ message: 'Notification deleted.' });
}));

router.post('/staff/announcements', auth, allow('ADMIN', 'FACULTY'), asyncHandler(async (req, res) => {
  const parsed = normalizeAnnouncementPayload(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const ann = parsed.value;

  if (req.user.role === 'FACULTY' && ann.scope !== 'CLASS') {
    return res.status(403).json({ message: 'Faculty can only send announcements to their assigned classes.' });
  }

  let recipientRows = [];
  if (ann.scope === 'ALL') {
    [recipientRows] = await db.query('SELECT id user_id FROM users WHERE active = 1 AND id <> ?', [req.user.id]);
  } else if (ann.scope === 'DEPARTMENT') {
    [recipientRows] = await db.query(
      `SELECT u.id user_id FROM users u
       LEFT JOIN students st ON st.user_id = u.id
       LEFT JOIN faculty f ON f.user_id = u.id
       WHERE u.active = 1 AND (st.department_id = ? OR f.department_id = ?) AND u.id <> ?`,
      [ann.targetId, ann.targetId, req.user.id]
    );
  } else {
    if (req.user.role === 'FACULTY') {
      const [assigned] = await db.query(
        `SELECT fa.id FROM faculty_assignments fa
         JOIN faculty f ON f.id = fa.faculty_id
         WHERE f.user_id = ? AND fa.class_id = ? LIMIT 1`,
        [req.user.id, ann.targetId]
      );
      if (!assigned.length) {
        return res.status(403).json({ message: 'You can only announce to classes assigned to you.' });
      }
    }
    [recipientRows] = await db.query(
      `SELECT u.id user_id FROM students st
       JOIN users u ON u.id = st.user_id
       WHERE st.class_id = ? AND u.active = 1`,
      [ann.targetId]
    );
  }

  if (recipientRows.length === 0) {
    return res.status(404).json({ message: 'No active recipients found for the selected target.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const rec of recipientRows) {
      await conn.query(
        `INSERT INTO notifications (user_id, category, severity, title, message, action_url, created_by)
         VALUES (?, 'ANNOUNCEMENT', ?, ?, ?, '/notifications', ?)`,
        [rec.user_id, ann.severity, ann.title, ann.message, req.user.id]
      );
    }
    await recordAudit(conn, req, {
      action: 'ANNOUNCEMENT_BROADCAST',
      entityType: 'NOTIFICATION',
      entityId: ann.targetId || 'ALL',
      summary: `Sent "${ann.title}" to ${recipientRows.length} recipients (${ann.scope})`,
      metadata: { ...ann, recipientCount: recipientRows.length }
    });
    await conn.commit();
    res.status(201).json({
      recipientCount: recipientRows.length,
      message: `Announcement sent to ${recipientRows.length} recipient(s).`
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

router.post('/admin/notifications/scan-low-attendance', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const [studentRows] = await db.query(
    `SELECT st.user_id, sub.id subject_id, sub.name subject_name,
            COUNT(a.id) conducted, SUM(a.status = 'PRESENT') present
     FROM attendance a
     JOIN students st ON st.id = a.student_id
     JOIN attendance_sessions x ON x.id = a.session_id
     JOIN subjects sub ON sub.id = x.subject_id
     GROUP BY st.user_id, sub.id, sub.name`
  );

  const [existingAlerts] = await db.query(
    `SELECT user_id, title FROM notifications
     WHERE category = 'ATTENDANCE_ALERT' AND is_read = 0`
  );
  const unreadKeys = new Set();
  for (const row of studentRows) {
    const match = existingAlerts.find(
      al => Number(al.user_id) === Number(row.user_id) && String(al.title).includes(row.subject_name)
    );
    if (match) unreadKeys.add(`${row.user_id}:${row.subject_id}`);
  }

  const alerts = buildLowAttendanceAlerts(studentRows, unreadKeys, 75);
  if (alerts.length > 0) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      for (const alert of alerts) {
        await conn.query(
          `INSERT INTO notifications (user_id, category, severity, title, message, action_url, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [alert.userId, alert.category, alert.severity, alert.title, alert.message, alert.actionUrl, req.user.id]
        );
      }
      await recordAudit(conn, req, {
        action: 'LOW_ATTENDANCE_SCAN',
        entityType: 'NOTIFICATION',
        summary: `Dispatched ${alerts.length} low-attendance alert(s)`,
        metadata: { createdCount: alerts.length }
      });
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  res.json({ createdCount: alerts.length, message: `Generated ${alerts.length} new attendance alert(s).` });
}));

/* -------------------------------------------------------------------------- */
/* Audit Logs                                                                 */
/* -------------------------------------------------------------------------- */

async function fetchAuditLogs(filter) {
  const clauses = ['1=1'];
  const params = [];
  if (filter.from) {
    clauses.push('DATE(al.created_at) >= ?');
    params.push(filter.from);
  }
  if (filter.to) {
    clauses.push('DATE(al.created_at) <= ?');
    params.push(filter.to);
  }
  if (filter.role) {
    clauses.push('al.actor_role = ?');
    params.push(filter.role);
  }
  if (filter.action) {
    clauses.push('al.action LIKE ?');
    params.push(`%${filter.action}%`);
  }
  if (filter.search) {
    clauses.push('(al.summary LIKE ? OR u.name LIKE ? OR al.entity_type LIKE ?)');
    params.push(`%${filter.search}%`, `%${filter.search}%`, `%${filter.search}%`);
  }

  const [rows] = await db.query(
    `SELECT al.*, u.name actor_name, u.email actor_email
     FROM audit_logs al
     LEFT JOIN users u ON u.id = al.actor_user_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT ?`,
    [...params, filter.limit]
  );
  return rows;
}

router.get('/admin/audit-logs', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const parsed = normalizeAuditFilter(req.query);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const rows = await fetchAuditLogs(parsed.value);
  res.json({
    summary: summarizeAuditLogs(rows),
    logs: rows.map(formatAuditLog)
  });
}));

router.get('/admin/audit-logs/export', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const parsed = normalizeAuditFilter({ ...req.query, limit: req.query.limit || 500 });
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const rows = await fetchAuditLogs(parsed.value);
  const csv = auditLogsToCsv(rows.map(formatAuditLog));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="audit-logs.csv"');
  res.send(csv);
}));

/* -------------------------------------------------------------------------- */
/* Exam Eligibility & Condonation Overrides                                   */
/* -------------------------------------------------------------------------- */

const ELIGIBILITY_QUERY = `
  SELECT st.id student_id, u.name student_name, st.roll_number,
         c.id class_id, c.year_level, c.section, c.academic_year,
         d.name department_name,
         sub.id subject_id, sub.code subject_code, sub.name subject_name,
         COUNT(a.id) conducted,
         SUM(a.status = 'PRESENT') present,
         SUM(a.status = 'ABSENT') absent,
         SUM(a.status = 'LATE') late,
         ov.decision override_decision,
         ov.reason override_reason,
         approver.name override_by_name
  FROM students st
  JOIN users u ON u.id = st.user_id
  JOIN classes c ON c.id = st.class_id
  JOIN departments d ON d.id = st.department_id
  JOIN attendance a ON a.student_id = st.id
  JOIN attendance_sessions x ON x.id = a.session_id
  JOIN subjects sub ON sub.id = x.subject_id
  LEFT JOIN exam_eligibility_overrides ov
    ON ov.student_id = st.id AND ov.subject_id = sub.id AND ov.academic_year = c.academic_year
  LEFT JOIN users approver ON approver.id = ov.approved_by
`;

router.get('/admin/exam-eligibility', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const clauses = ['1=1'];
  const params = [];
  if (req.query.classId) {
    clauses.push('st.class_id = ?');
    params.push(Number(req.query.classId));
  }
  if (req.query.departmentId) {
    clauses.push('st.department_id = ?');
    params.push(Number(req.query.departmentId));
  }
  if (req.query.subjectId) {
    clauses.push('sub.id = ?');
    params.push(Number(req.query.subjectId));
  }

  const [rows] = await db.query(
    `${ELIGIBILITY_QUERY}
     WHERE ${clauses.join(' AND ')}
     GROUP BY st.id, u.name, st.roll_number, c.id, c.year_level, c.section, c.academic_year,
              d.name, sub.id, sub.code, sub.name, ov.decision, ov.reason, approver.name
     ORDER BY u.name ASC, sub.name ASC
     LIMIT 500`,
    params
  );

  let records = rows.map(evaluateSubjectEligibility);
  const statusFilter = req.query.status ? String(req.query.status).trim().toUpperCase() : '';
  if (statusFilter) {
    records = records.filter(r => r.effectiveStatus === statusFilter);
  }

  res.json({
    summary: summarizeEligibilityReport(records),
    records
  });
}));

router.post('/admin/exam-eligibility/override', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const parsed = normalizeEligibilityOverride(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const ov = parsed.value;

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [students] = await conn.query('SELECT id, user_id FROM students WHERE id = ?', [ov.studentId]);
    if (!students[0]) {
      await conn.rollback();
      return res.status(404).json({ message: 'Student not found.' });
    }
    const [subjects] = await conn.query('SELECT id, name FROM subjects WHERE id = ?', [ov.subjectId]);
    if (!subjects[0]) {
      await conn.rollback();
      return res.status(404).json({ message: 'Subject not found.' });
    }

    await conn.query(
      `INSERT INTO exam_eligibility_overrides
       (student_id, subject_id, academic_year, decision, reason, approved_by)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE decision = VALUES(decision), reason = VALUES(reason), approved_by = VALUES(approved_by)`,
      [ov.studentId, ov.subjectId, ov.academicYear, ov.decision, ov.reason, req.user.id]
    );

    await conn.query(
      `INSERT INTO notifications (user_id, category, severity, title, message, action_url, created_by)
       VALUES (?, 'ATTENDANCE_ALERT', ?, ?, ?, '/exam-eligibility', ?)`,
      [
        students[0].user_id,
        ov.decision === 'DETAINED' ? 'CRITICAL' : 'INFO',
        `Exam eligibility updated for ${subjects[0].name}: ${ov.decision}`,
        `An administrator updated your exam eligibility for ${subjects[0].name} (${ov.academicYear}) to ${ov.decision}. Reason: ${ov.reason}`,
        req.user.id
      ]
    );

    await recordAudit(conn, req, {
      action: 'EXAM_ELIGIBILITY_OVERRIDE',
      entityType: 'EXAM_ELIGIBILITY',
      entityId: `${ov.studentId}:${ov.subjectId}`,
      summary: `Set ${subjects[0].name} eligibility to ${ov.decision} for student #${ov.studentId}`,
      metadata: ov
    });

    await conn.commit();
    res.json({ message: `Exam eligibility decision (${ov.decision}) saved.` });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

router.get('/student/exam-eligibility', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `${ELIGIBILITY_QUERY}
     WHERE st.user_id = ?
     GROUP BY st.id, u.name, st.roll_number, c.id, c.year_level, c.section, c.academic_year,
              d.name, sub.id, sub.code, sub.name, ov.decision, ov.reason, approver.name
     ORDER BY sub.name ASC`,
    [req.user.id]
  );

  const records = rows.map(evaluateSubjectEligibility);
  res.json({
    summary: summarizeEligibilityReport(records),
    records
  });
}));

/* -------------------------------------------------------------------------- */
/* Bulk Student CSV Import                                                    */
/* -------------------------------------------------------------------------- */

router.get('/admin/students/bulk-template', auth, allow('ADMIN'), (req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="student-import-template.csv"');
  res.send(generateStudentCsvTemplate());
});

router.post('/admin/students/bulk-import', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const { csvText, dryRun = true, defaultPassword } = req.body || {};
  const [departments] = await db.query('SELECT id, code, name FROM departments');
  const [classes] = await db.query('SELECT id, department_id, year_level, section, academic_year FROM classes');

  const parsed = validateStudentImportCsv(
    csvText,
    departments,
    classes,
    defaultPassword || 'Student@123'
  );
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  const preview = parsed.value;
  if (dryRun) {
    return res.json({
      dryRun: true,
      ...preview,
      message: `Validated ${preview.totalRows} row(s): ${preview.validCount} ready, ${preview.invalidCount} with errors.`
    });
  }

  if (preview.validCount === 0) {
    return res.status(400).json({ message: 'No valid student rows available to import.', ...preview });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let importedCount = 0;
    const skippedExisting = [];

    for (const row of preview.validRows) {
      const [existingUser] = await conn.query('SELECT id FROM users WHERE email = ?', [row.email]);
      const [existingRoll] = await conn.query('SELECT id FROM students WHERE roll_number = ?', [row.rollNumber]);
      if (existingUser.length > 0 || existingRoll.length > 0) {
        skippedExisting.push({
          rowNumber: row.rowNumber,
          rollNumber: row.rollNumber,
          email: row.email,
          reason: existingUser.length > 0 ? 'Email already exists' : 'Roll number already exists'
        });
        continue;
      }

      const hash = await bcrypt.hash(row.password, 10);
      const [userRes] = await conn.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [row.name, row.email, hash, 'STUDENT']
      );
      await conn.query(
        'INSERT INTO students (user_id, roll_number, department_id, class_id, phone) VALUES (?, ?, ?, ?, ?)',
        [userRes.insertId, row.rollNumber, row.departmentId, row.classId, row.phone]
      );
      importedCount += 1;
    }

    await recordAudit(conn, req, {
      action: 'BULK_STUDENT_IMPORT',
      entityType: 'STUDENT',
      summary: `Bulk imported ${importedCount} student(s) (${skippedExisting.length} existing skipped, ${preview.invalidCount} invalid)`,
      metadata: { importedCount, skippedCount: skippedExisting.length, invalidCount: preview.invalidCount }
    });

    await conn.commit();
    res.status(201).json({
      dryRun: false,
      importedCount,
      skippedExisting,
      invalidRows: preview.invalidRows,
      message: `Imported ${importedCount} student(s) successfully.`
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

module.exports = router;
