const router = require('express').Router();
const db = require('./db');
const { auth, allow, validatePositiveIntParam, asyncHandler } = require('./middleware');
const { parsePaginationQuery, buildPaginatedResponse } = require('./pagination-helper');
const { buildAuditEntry } = require('./audit-service');

const VALID_ATTENDANCE_STATUSES = Object.freeze(['PRESENT', 'ABSENT', 'LATE']);

function isIsoCalendarDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str.trim())) return false;
  const [y, m, d] = str.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

async function logAttendanceHistory(conn, {
  attendanceId = null,
  sessionId,
  studentId,
  previousStatus = null,
  newStatus,
  changeSource = 'FACULTY_MARK',
  changedByUserId = null,
  note = null
}) {
  try {
    await conn.query(
      `INSERT INTO attendance_change_history
       (attendance_id, session_id, student_id, previous_status, new_status, change_source, changed_by_user_id, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [attendanceId, sessionId, studentId, previousStatus, newStatus, changeSource, changedByUserId, note]
    );
  } catch (err) {
    console.error('Attendance history insert skipped:', err.message);
  }
}

async function logManagementAudit(executor, req, details) {
  try {
    const entry = buildAuditEntry({
      actorUserId: req.user?.id || null,
      actorRole: req.user?.role || 'SYSTEM',
      ipAddress: req.ip || null,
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
    console.error('Audit log skipped:', err.message);
  }
}

/* -------------------------------------------------------------------------- */
/* Paginated & Searchable Admin Directory Endpoints                           */
/* -------------------------------------------------------------------------- */

router.get('/admin/students/search', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const pag = parsePaginationQuery(req.query, {
    allowedSorts: {
      id: 's.id',
      name: 'u.name',
      roll_number: 's.roll_number',
      department: 'd.name',
      year_level: 'c.year_level'
    },
    defaultSort: 'id',
    defaultDir: 'DESC'
  });
  if (pag.error) return res.status(400).json({ message: pag.error });
  const { page, pageSize, offset, sortColumn, sortDir, search } = pag.value;

  const clauses = ['1=1'];
  const params = [];
  if (req.query.departmentId) {
    clauses.push('s.department_id = ?');
    params.push(Number(req.query.departmentId));
  }
  if (req.query.classId) {
    clauses.push('s.class_id = ?');
    params.push(Number(req.query.classId));
  }
  if (search) {
    clauses.push('(u.name LIKE ? OR u.email LIKE ? OR s.roll_number LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereSql = clauses.join(' AND ');
  const [[countRow]] = await db.query(
    `SELECT COUNT(*) total
     FROM students s
     JOIN users u ON u.id = s.user_id
     WHERE ${whereSql}`,
    params
  );

  const [rows] = await db.query(
    `SELECT s.id, s.roll_number, s.phone, u.name, u.email, u.active,
            s.department_id, s.class_id, d.name department_name, c.year_level, c.section
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN departments d ON d.id = s.department_id
     JOIN classes c ON c.id = s.class_id
     WHERE ${whereSql}
     ORDER BY ${sortColumn} ${sortDir}
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  res.json(buildPaginatedResponse(rows, countRow?.total || 0, pag.value));
}));

router.get('/admin/faculty/search', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const pag = parsePaginationQuery(req.query, {
    allowedSorts: {
      id: 'f.id',
      name: 'u.name',
      employee_code: 'f.employee_code',
      department: 'd.name'
    },
    defaultSort: 'id',
    defaultDir: 'DESC'
  });
  if (pag.error) return res.status(400).json({ message: pag.error });
  const { pageSize, offset, sortColumn, sortDir, search } = pag.value;

  const clauses = ['1=1'];
  const params = [];
  if (req.query.departmentId) {
    clauses.push('f.department_id = ?');
    params.push(Number(req.query.departmentId));
  }
  if (search) {
    clauses.push('(u.name LIKE ? OR u.email LIKE ? OR f.employee_code LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereSql = clauses.join(' AND ');
  const [[countRow]] = await db.query(
    `SELECT COUNT(*) total
     FROM faculty f
     JOIN users u ON u.id = f.user_id
     WHERE ${whereSql}`,
    params
  );

  const [rows] = await db.query(
    `SELECT f.id, f.employee_code, f.department_id, f.phone, u.name, u.email, u.active,
            d.name department_name,
            (SELECT COUNT(*) FROM faculty_assignments fa WHERE fa.faculty_id = f.id) assignment_count
     FROM faculty f
     JOIN users u ON u.id = f.user_id
     JOIN departments d ON d.id = f.department_id
     WHERE ${whereSql}
     ORDER BY ${sortColumn} ${sortDir}
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  res.json(buildPaginatedResponse(rows, countRow?.total || 0, pag.value));
}));

/* -------------------------------------------------------------------------- */
/* Paginated, Filterable & Sortable Attendance Reports                        */
/* -------------------------------------------------------------------------- */

router.get('/admin/reports/search', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const { from, to, classId, subjectId, departmentId, status } = req.query;
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  if ((from && !isoDate.test(from)) || (to && !isoDate.test(to))) {
    return res.status(400).json({ message: 'Dates must use YYYY-MM-DD format.' });
  }
  if (from && to && from > to) {
    return res.status(400).json({ message: 'Start date cannot be after end date.' });
  }
  if (status && !VALID_ATTENDANCE_STATUSES.includes(String(status).toUpperCase())) {
    return res.status(400).json({ message: 'Invalid status filter.' });
  }

  const pag = parsePaginationQuery(req.query, {
    allowedSorts: {
      session_date: 'x.session_date',
      student_name: 'u.name',
      roll_number: 's.roll_number',
      subject_name: 'sub.name',
      status: 'a.status'
    },
    defaultSort: 'session_date',
    defaultDir: 'DESC'
  });
  if (pag.error) return res.status(400).json({ message: pag.error });
  const { pageSize, offset, sortColumn, sortDir, search } = pag.value;

  const clauses = ['1=1'];
  const params = [];
  if (from) { clauses.push('x.session_date >= ?'); params.push(from); }
  if (to) { clauses.push('x.session_date <= ?'); params.push(to); }
  if (classId) { clauses.push('x.class_id = ?'); params.push(Number(classId)); }
  if (subjectId) { clauses.push('x.subject_id = ?'); params.push(Number(subjectId)); }
  if (departmentId) { clauses.push('c.department_id = ?'); params.push(Number(departmentId)); }
  if (status) { clauses.push('a.status = ?'); params.push(String(status).toUpperCase()); }
  if (search) {
    clauses.push('(u.name LIKE ? OR s.roll_number LIKE ? OR sub.name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereSql = clauses.join(' AND ');
  const [[summaryRow]] = await db.query(
    `SELECT COUNT(*) total,
            SUM(a.status = 'PRESENT') present,
            SUM(a.status = 'ABSENT') absent,
            SUM(a.status = 'LATE') late
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     JOIN users u ON u.id = s.user_id
     JOIN attendance_sessions x ON x.id = a.session_id
     JOIN subjects sub ON sub.id = x.subject_id
     JOIN classes c ON c.id = x.class_id
     WHERE ${whereSql}`,
    params
  );

  const total = Number(summaryRow?.total || 0);
  const present = Number(summaryRow?.present || 0);
  const summary = {
    total,
    present,
    absent: Number(summaryRow?.absent || 0),
    late: Number(summaryRow?.late || 0),
    percentage: total ? Math.round((present / total) * 1000) / 10 : 0
  };

  const [rows] = await db.query(
    `SELECT a.id, u.name student_name, s.roll_number, sub.name subject_name, sub.code subject_code,
            x.session_date, x.period_label, a.status, c.year_level, c.section, d.name department_name
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     JOIN users u ON u.id = s.user_id
     JOIN attendance_sessions x ON x.id = a.session_id
     JOIN subjects sub ON sub.id = x.subject_id
     JOIN classes c ON c.id = x.class_id
     JOIN departments d ON d.id = c.department_id
     WHERE ${whereSql}
     ORDER BY ${sortColumn} ${sortDir}, u.name ASC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  res.json(buildPaginatedResponse(rows, total, pag.value, { summary }));
}));

/* -------------------------------------------------------------------------- */
/* Bulk Attendance Processing & Attendance Change History                     */
/* -------------------------------------------------------------------------- */

router.post('/faculty/attendance/bulk', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const { class_id, subject_id, sessions } = req.body || {};
  const classId = Number(class_id);
  const subjectId = Number(subject_id);

  if (!Number.isSafeInteger(classId) || classId <= 0 || !Number.isSafeInteger(subjectId) || subjectId <= 0) {
    return res.status(400).json({ message: 'Provide valid class_id and subject_id.' });
  }
  if (!Array.isArray(sessions) || sessions.length === 0 || sessions.length > 31) {
    return res.status(400).json({ message: 'Provide between 1 and 31 sessions in a bulk batch.' });
  }

  for (const s of sessions) {
    const period = String(s?.period_label || 'Regular').trim();
    if (!isIsoCalendarDate(s?.session_date) || !period || period.length > 30 || !Array.isArray(s?.records) || !s.records.length) {
      return res.status(400).json({ message: 'Each bulk session requires a valid calendar session_date, period_label, and non-empty records.' });
    }
    for (const rec of s.records) {
      if (!Number.isSafeInteger(Number(rec?.student_id)) || !VALID_ATTENDANCE_STATUSES.includes(rec?.status)) {
        return res.status(400).json({ message: 'Each attendance record needs a valid student_id and status (PRESENT, ABSENT, or LATE).' });
      }
    }
  }

  const [[fac]] = await db.query('SELECT id FROM faculty WHERE user_id = ?', [req.user.id]);
  if (!fac) return res.status(403).json({ message: 'Faculty profile not found.' });

  const [assigned] = await db.query(
    'SELECT id FROM faculty_assignments WHERE faculty_id = ? AND class_id = ? AND subject_id = ?',
    [fac.id, classId, subjectId]
  );
  if (!assigned.length) {
    return res.status(403).json({ message: 'You are not assigned to this class and subject.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [students] = await conn.query('SELECT id FROM students WHERE class_id = ?', [classId]);
    const allowedIds = new Set(students.map(st => Number(st.id)));

    let sessionsProcessed = 0;
    let recordsProcessed = 0;

    for (const item of sessions) {
      const period = String(item.period_label || 'Regular').trim();
      const [ss] = await conn.query(
        `INSERT INTO attendance_sessions (class_id, subject_id, faculty_id, session_date, period_label)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
        [classId, subjectId, fac.id, item.session_date, period]
      );
      const sessionId = ss.insertId;
      sessionsProcessed += 1;

      for (const rec of item.records) {
        const studentId = Number(rec.student_id);
        if (!allowedIds.has(studentId)) {
          throw Object.assign(new Error(`Student #${studentId} does not belong to class #${classId}.`), { status: 400 });
        }

        const [prevRows] = await conn.query(
          'SELECT id, status FROM attendance WHERE session_id = ? AND student_id = ? LIMIT 1',
          [sessionId, studentId]
        );
        const prev = prevRows[0] || null;

        const [upsertRes] = await conn.query(
          `INSERT INTO attendance (session_id, student_id, status, marked_by)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status = VALUES(status), marked_by = VALUES(marked_by)`,
          [sessionId, studentId, rec.status, fac.id]
        );
        const attendanceId = prev?.id || upsertRes.insertId || null;

        if (!prev || prev.status !== rec.status) {
          await logAttendanceHistory(conn, {
            attendanceId,
            sessionId,
            studentId,
            previousStatus: prev?.status || null,
            newStatus: rec.status,
            changeSource: 'FACULTY_MARK',
            changedByUserId: req.user.id,
            note: 'Bulk attendance upload'
          });
        }
        recordsProcessed += 1;
      }
    }

    await logManagementAudit(conn, req, {
      action: 'BULK_ATTENDANCE_PROCESSED',
      entityType: 'ATTENDANCE_SESSION',
      entityId: `${classId}:${subjectId}`,
      summary: `Bulk processed ${sessionsProcessed} session(s) and ${recordsProcessed} attendance record(s)`,
      metadata: { classId, subjectId, sessionsProcessed, recordsProcessed }
    });

    await conn.commit();
    res.status(201).json({
      sessionsProcessed,
      recordsProcessed,
      message: `Saved ${recordsProcessed} attendance record(s) across ${sessionsProcessed} session(s).`
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

router.get('/faculty/sessions/:sessionId/history', auth, allow('FACULTY'), validatePositiveIntParam('sessionId'), asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.sessionId);
  const [owned] = await db.query(
    `SELECT x.id FROM attendance_sessions x
     JOIN faculty f ON f.id = x.faculty_id
     WHERE x.id = ? AND f.user_id = ?`,
    [sessionId, req.user.id]
  );
  if (!owned.length) {
    return res.status(404).json({ message: 'Attendance session not found.' });
  }

  const [rows] = await db.query(
    `SELECT h.id, h.student_id, u.name student_name, st.roll_number,
            h.previous_status, h.new_status, h.change_source, h.note, h.changed_at,
            actor.name changed_by_name
     FROM attendance_change_history h
     JOIN students st ON st.id = h.student_id
     JOIN users u ON u.id = st.user_id
     LEFT JOIN users actor ON actor.id = h.changed_by_user_id
     WHERE h.session_id = ?
     ORDER BY h.changed_at DESC, h.id DESC
     LIMIT 200`,
    [sessionId]
  );
  res.json(rows);
}));

router.get('/student/attendance-history', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT h.id, x.session_date, x.period_label, sub.name subject_name,
            h.previous_status, h.new_status, h.change_source, h.note, h.changed_at,
            actor.name changed_by_name
     FROM attendance_change_history h
     JOIN students st ON st.id = h.student_id
     JOIN attendance_sessions x ON x.id = h.session_id
     JOIN subjects sub ON sub.id = x.subject_id
     LEFT JOIN users actor ON actor.id = h.changed_by_user_id
     WHERE st.user_id = ?
     ORDER BY h.changed_at DESC, h.id DESC
     LIMIT 100`,
    [req.user.id]
  );
  res.json(rows);
}));

module.exports = router;
