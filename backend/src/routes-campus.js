const router = require('express').Router();
const db = require('./db');
const { auth, allow, validatePositiveIntParam, asyncHandler } = require('./middleware');
const {
  generateCheckinCode,
  normalizeCheckinCreation,
  normalizeCheckinSubmission,
  evaluateCheckinTiming,
  formatCheckinToken
} = require('./checkin-service');
const {
  buildDepartmentComparison,
  buildClassComparison,
  departmentComparisonToCsv
} = require('./department-analytics');
const {
  calculateStudentStreaks,
  buildClassConsistencyLeaderboard
} = require('./attendance-streaks');
const {
  normalizeGuardianContact,
  buildShortageNoticeDocument,
  formatGuardianContact
} = require('./guardian-service');
const { buildAuditEntry } = require('./audit-service');

async function writeAudit(executor, req, details) {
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
    console.error('Audit log write skipped:', err.message);
  }
}

/* -------------------------------------------------------------------------- */
/* Timed Session Check-In Codes                                               */
/* -------------------------------------------------------------------------- */

router.get('/faculty/checkin-tokens', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT t.*, x.session_date, x.period_label,
            c.year_level, c.section, sub.name subject_name, sub.code subject_code,
            (SELECT COUNT(*) FROM attendance a WHERE a.session_id = t.session_id AND a.status IN ('PRESENT','LATE')) checked_in_count,
            (SELECT COUNT(*) FROM students st WHERE st.class_id = t.class_id) class_strength
     FROM attendance_checkin_tokens t
     JOIN attendance_sessions x ON x.id = t.session_id
     JOIN classes c ON c.id = t.class_id
     JOIN subjects sub ON sub.id = t.subject_id
     JOIN faculty f ON f.id = t.faculty_id
     WHERE f.user_id = ?
     ORDER BY t.created_at DESC, t.id DESC
     LIMIT 30`,
    [req.user.id]
  );
  res.json(rows.map(row => formatCheckinToken(row)));
}));

router.post('/faculty/checkin-tokens', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const parsed = normalizeCheckinCreation(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const payload = parsed.value;

  const [[fac]] = await db.query('SELECT id FROM faculty WHERE user_id = ?', [req.user.id]);
  if (!fac) return res.status(403).json({ message: 'Faculty profile not found.' });

  const [assigned] = await db.query(
    'SELECT id FROM faculty_assignments WHERE faculty_id = ? AND class_id = ? AND subject_id = ?',
    [fac.id, payload.classId, payload.subjectId]
  );
  if (!assigned.length) {
    return res.status(403).json({ message: 'You are not assigned to this class and subject.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [sessionRes] = await conn.query(
      `INSERT INTO attendance_sessions (class_id, subject_id, faculty_id, session_date, period_label)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
      [payload.classId, payload.subjectId, fac.id, payload.sessionDate, payload.periodLabel]
    );
    const sessionId = sessionRes.insertId;

    await conn.query(
      'UPDATE attendance_checkin_tokens SET is_closed = 1 WHERE session_id = ? AND is_closed = 0',
      [sessionId]
    );

    let tokenCode = generateCheckinCode(6);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const [dup] = await conn.query('SELECT id FROM attendance_checkin_tokens WHERE token_code = ?', [tokenCode]);
      if (!dup.length) break;
      tokenCode = generateCheckinCode(6);
    }

    const expiresAt = new Date(Date.now() + payload.durationMinutes * 60 * 1000);
    const expiresSql = expiresAt.toISOString().slice(0, 19).replace('T', ' ');

    const [created] = await conn.query(
      `INSERT INTO attendance_checkin_tokens
       (session_id, class_id, subject_id, faculty_id, token_code, expires_at, grace_minutes, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [sessionId, payload.classId, payload.subjectId, fac.id, tokenCode, expiresSql, payload.graceMinutes, payload.note]
    );

    await writeAudit(conn, req, {
      action: 'CHECKIN_TOKEN_CREATED',
      entityType: 'CHECKIN_TOKEN',
      entityId: created.insertId,
      summary: `Opened ${payload.durationMinutes}-min self check-in code ${tokenCode}`,
      metadata: { sessionId, classId: payload.classId, subjectId: payload.subjectId, durationMinutes: payload.durationMinutes }
    });

    await conn.commit();
    res.status(201).json({
      id: created.insertId,
      sessionId,
      tokenCode,
      expiresAt: expiresSql,
      graceMinutes: payload.graceMinutes,
      message: `Check-in code ${tokenCode} is now active.`
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

router.patch('/faculty/checkin-tokens/:id/close', auth, allow('FACULTY'), validatePositiveIntParam('id'), asyncHandler(async (req, res) => {
  const [result] = await db.query(
    `UPDATE attendance_checkin_tokens t
     JOIN faculty f ON f.id = t.faculty_id
     SET t.is_closed = 1
     WHERE t.id = ? AND f.user_id = ? AND t.is_closed = 0`,
    [Number(req.params.id), req.user.id]
  );
  if (!result.affectedRows) {
    return res.status(404).json({ message: 'Active check-in session not found.' });
  }
  res.json({ message: 'Check-in window closed.' });
}));

router.post('/student/checkin', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const parsed = normalizeCheckinSubmission(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const { tokenCode } = parsed.value;

  const [[student]] = await db.query('SELECT id, class_id FROM students WHERE user_id = ?', [req.user.id]);
  if (!student) return res.status(404).json({ message: 'Student profile not found.' });

  const [tokens] = await db.query(
    `SELECT t.*, sub.name subject_name, x.session_date, x.period_label
     FROM attendance_checkin_tokens t
     JOIN subjects sub ON sub.id = t.subject_id
     JOIN attendance_sessions x ON x.id = t.session_id
     WHERE t.token_code = ?
     LIMIT 1`,
    [tokenCode]
  );

  const token = tokens[0];
  if (!token) {
    return res.status(404).json({ message: 'Invalid check-in code.' });
  }
  if (Number(token.class_id) !== Number(student.class_id)) {
    return res.status(403).json({ message: 'This check-in code belongs to a different class.' });
  }

  const timing = evaluateCheckinTiming(token);
  if (!timing.allowed) {
    return res.status(409).json({ message: timing.reason });
  }

  await db.query(
    `INSERT INTO attendance (session_id, student_id, status, marked_by)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = VALUES(status), marked_by = VALUES(marked_by)`,
    [token.session_id, student.id, timing.status, token.faculty_id]
  );

  res.status(201).json({
    status: timing.status,
    subjectName: token.subject_name,
    sessionDate: token.session_date,
    periodLabel: token.period_label,
    message: `Checked in as ${timing.status} for ${token.subject_name}.`
  });
}));

router.get('/student/checkin-history', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT a.id, a.status, a.updated_at, x.session_date, x.period_label, sub.name subject_name, sub.code subject_code
     FROM attendance a
     JOIN students st ON st.id = a.student_id
     JOIN attendance_sessions x ON x.id = a.session_id
     JOIN subjects sub ON sub.id = x.subject_id
     WHERE st.user_id = ?
     ORDER BY a.updated_at DESC
     LIMIT 15`,
    [req.user.id]
  );
  res.json(rows);
}));

/* -------------------------------------------------------------------------- */
/* Department & Faculty Workload Analytics                                    */
/* -------------------------------------------------------------------------- */

router.get('/admin/analytics/departments', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const [deptRows] = await db.query(
    `SELECT d.id department_id, d.code department_code, d.name department_name,
            (SELECT COUNT(*) FROM students s WHERE s.department_id = d.id) student_count,
            (SELECT COUNT(*) FROM faculty f WHERE f.department_id = d.id) faculty_count,
            (SELECT COUNT(*) FROM classes c WHERE c.department_id = d.id) class_count,
            COUNT(DISTINCT x.id) sessions_conducted,
            COUNT(a.id) total_records,
            SUM(a.status = 'PRESENT') present_records,
            SUM(a.status = 'ABSENT') absent_records,
            SUM(a.status = 'LATE') late_records
     FROM departments d
     LEFT JOIN classes c ON c.department_id = d.id
     LEFT JOIN attendance_sessions x ON x.class_id = c.id
     LEFT JOIN attendance a ON a.session_id = x.id
     GROUP BY d.id, d.code, d.name`
  );

  const [studentBandRows] = await db.query(
    `SELECT st.department_id,
            ROUND(100 * SUM(a.status = 'PRESENT') / NULLIF(COUNT(a.id), 0), 1) percentage
     FROM students st
     JOIN attendance a ON a.student_id = st.id
     GROUP BY st.id, st.department_id`
  );

  const [classRows] = await db.query(
    `SELECT c.id class_id, c.year_level, c.section, c.academic_year, d.name department_name,
            (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) student_count,
            COUNT(DISTINCT x.id) sessions_conducted,
            COUNT(a.id) total_records,
            SUM(a.status = 'PRESENT') present_records,
            SUM(a.status = 'ABSENT') absent_records,
            SUM(a.status = 'LATE') late_records
     FROM classes c
     JOIN departments d ON d.id = c.department_id
     LEFT JOIN attendance_sessions x ON x.class_id = c.id
     LEFT JOIN attendance a ON a.session_id = x.id
     GROUP BY c.id, c.year_level, c.section, c.academic_year, d.name
     ORDER BY d.name, c.year_level, c.section`
  );

  const [facultyRows] = await db.query(
    `SELECT f.id faculty_id, u.name faculty_name, f.employee_code, d.name department_name,
            (SELECT COUNT(*) FROM faculty_assignments fa WHERE fa.faculty_id = f.id) assigned_subjects,
            (SELECT COUNT(*) FROM timetable_slots ts WHERE ts.faculty_id = f.id AND ts.is_active = 1) weekly_timetable_slots,
            COUNT(DISTINCT x.id) sessions_conducted,
            COUNT(a.id) total_records,
            SUM(a.status = 'PRESENT') present_records
     FROM faculty f
     JOIN users u ON u.id = f.user_id
     JOIN departments d ON d.id = f.department_id
     LEFT JOIN attendance_sessions x ON x.faculty_id = f.id
     LEFT JOIN attendance a ON a.session_id = x.id
     GROUP BY f.id, u.name, f.employee_code, d.name
     ORDER BY sessions_conducted DESC, u.name ASC`
  );

  const deptAnalytics = buildDepartmentComparison(deptRows, studentBandRows);
  const classAnalytics = buildClassComparison(classRows, facultyRows);

  if (String(req.query.format || '').toLowerCase() === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="department-analytics.csv"');
    return res.send(departmentComparisonToCsv(deptAnalytics.departments));
  }

  res.json({
    ...deptAnalytics,
    ...classAnalytics
  });
}));

/* -------------------------------------------------------------------------- */
/* Student Streaks, Badges & Class Consistency                                */
/* -------------------------------------------------------------------------- */

router.get('/student/achievements', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const [records] = await db.query(
    `SELECT a.id, a.status, x.id session_id, x.session_date, sub.id subject_id, sub.name subject_name
     FROM attendance a
     JOIN students st ON st.id = a.student_id
     JOIN attendance_sessions x ON x.id = a.session_id
     JOIN subjects sub ON sub.id = x.subject_id
     WHERE st.user_id = ?
     ORDER BY x.session_date ASC, x.id ASC`,
    [req.user.id]
  );

  const overall = calculateStudentStreaks(records);

  const bySubject = new Map();
  for (const row of records) {
    if (!bySubject.has(row.subject_id)) {
      bySubject.set(row.subject_id, { subjectId: Number(row.subject_id), subjectName: row.subject_name, rows: [] });
    }
    bySubject.get(row.subject_id).rows.push(row);
  }
  const subjects = [...bySubject.values()].map(item => ({
    subjectId: item.subjectId,
    subjectName: item.subjectName,
    ...calculateStudentStreaks(item.rows).summary
  }));

  res.json({ ...overall, subjects });
}));

router.get('/faculty/class-consistency', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT st.id student_id, u.name student_name, st.roll_number,
            a.status, x.id session_id, x.session_date
     FROM faculty f
     JOIN faculty_assignments fa ON fa.faculty_id = f.id
     JOIN students st ON st.class_id = fa.class_id
     JOIN users u ON u.id = st.user_id
     JOIN attendance_sessions x ON x.class_id = fa.class_id AND x.subject_id = fa.subject_id
     JOIN attendance a ON a.session_id = x.id AND a.student_id = st.id
     WHERE f.user_id = ?
     ORDER BY x.session_date ASC, x.id ASC`,
    [req.user.id]
  );

  res.json({ leaderboard: buildClassConsistencyLeaderboard(rows) });
}));

/* -------------------------------------------------------------------------- */
/* Guardian Contacts & Shortage Notices                                       */
/* -------------------------------------------------------------------------- */

router.get('/student/guardians', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT g.*
     FROM student_guardians g
     JOIN students st ON st.id = g.student_id
     WHERE st.user_id = ?
     LIMIT 1`,
    [req.user.id]
  );
  res.json({ guardian: formatGuardianContact(rows[0] || null) });
}));

router.put('/student/guardians', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const parsed = normalizeGuardianContact(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const g = parsed.value;

  const [[student]] = await db.query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
  if (!student) return res.status(404).json({ message: 'Student profile not found.' });

  await db.query(
    `INSERT INTO student_guardians (student_id, guardian_name, relationship, email, phone, notify_on_shortage)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       guardian_name = VALUES(guardian_name),
       relationship = VALUES(relationship),
       email = VALUES(email),
       phone = VALUES(phone),
       notify_on_shortage = VALUES(notify_on_shortage)`,
    [student.id, g.guardianName, g.relationship, g.email, g.phone, g.notifyOnShortage ? 1 : 0]
  );

  res.json({ message: 'Guardian contact details saved.' });
}));

router.get('/admin/guardian-notices', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const threshold = 75;
  const [students] = await db.query(
    `SELECT st.id student_id, u.name student_name, st.roll_number,
            c.year_level, c.section, d.name department_name,
            COUNT(a.id) conducted,
            SUM(a.status = 'PRESENT') present,
            ROUND(100 * SUM(a.status = 'PRESENT') / NULLIF(COUNT(a.id), 0), 1) percentage,
            g.id guardian_id, g.guardian_name, g.relationship, g.email guardian_email, g.phone guardian_phone, g.notify_on_shortage
     FROM students st
     JOIN users u ON u.id = st.user_id
     JOIN classes c ON c.id = st.class_id
     JOIN departments d ON d.id = st.department_id
     JOIN attendance a ON a.student_id = st.id
     LEFT JOIN student_guardians g ON g.student_id = st.id
     GROUP BY st.id, u.name, st.roll_number, c.year_level, c.section, d.name,
              g.id, g.guardian_name, g.relationship, g.email, g.phone, g.notify_on_shortage
     HAVING percentage < ?
     ORDER BY percentage ASC`,
    [threshold]
  );

  const [history] = await db.query(
    `SELECT nl.*, u.name student_name, st.roll_number, g.guardian_name, sender.name sent_by_name
     FROM guardian_notice_logs nl
     JOIN students st ON st.id = nl.student_id
     JOIN users u ON u.id = st.user_id
     LEFT JOIN student_guardians g ON g.id = nl.guardian_id
     LEFT JOIN users sender ON sender.id = nl.sent_by
     ORDER BY nl.created_at DESC, nl.id DESC
     LIMIT 100`
  );

  res.json({ threshold, atRiskStudents: students, history });
}));

router.post('/admin/guardian-notices/generate', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const studentId = Number(req.body?.student_id);
  const customRemark = typeof req.body?.remark === 'string' ? req.body.remark.trim().slice(0, 400) : '';
  if (!Number.isSafeInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ message: 'Choose a valid student.' });
  }

  const [[student]] = await db.query(
    `SELECT st.id, st.user_id, st.roll_number, u.name student_name,
            c.year_level, c.section, d.name department_name,
            g.id guardian_id, g.guardian_name
     FROM students st
     JOIN users u ON u.id = st.user_id
     JOIN classes c ON c.id = st.class_id
     JOIN departments d ON d.id = st.department_id
     LEFT JOIN student_guardians g ON g.student_id = st.id
     WHERE st.id = ?`,
    [studentId]
  );
  if (!student) return res.status(404).json({ message: 'Student not found.' });

  const [subjectRows] = await db.query(
    `SELECT sub.name subjectName, COUNT(a.id) conducted, SUM(a.status = 'PRESENT') present,
            ROUND(100 * SUM(a.status = 'PRESENT') / NULLIF(COUNT(a.id), 0), 1) percentage
     FROM attendance a
     JOIN attendance_sessions x ON x.id = a.session_id
     JOIN subjects sub ON sub.id = x.subject_id
     WHERE a.student_id = ?
     GROUP BY sub.id, sub.name`,
    [studentId]
  );

  const totalConducted = subjectRows.reduce((s, r) => s + Number(r.conducted || 0), 0);
  const totalPresent = subjectRows.reduce((s, r) => s + Number(r.present || 0), 0);
  const overallPct = totalConducted ? Math.round((totalPresent / totalConducted) * 1000) / 10 : 0;

  const doc = buildShortageNoticeDocument({
    studentName: student.student_name,
    rollNumber: student.roll_number,
    className: `Year ${student.year_level} · ${student.section}`,
    departmentName: student.department_name,
    guardianName: student.guardian_name,
    attendancePercentage: overallPct,
    threshold: 75,
    present: totalPresent,
    conducted: totalConducted,
    subjects: subjectRows,
    customRemark
  });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [inserted] = await conn.query(
      `INSERT INTO guardian_notice_logs
       (student_id, guardian_id, attendance_percentage, threshold, notice_subject, notice_body, sent_by)
       VALUES (?, ?, ?, 75.00, ?, ?, ?)`,
      [studentId, student.guardian_id || null, overallPct, doc.noticeSubject, doc.noticeBody, req.user.id]
    );

    await conn.query(
      `INSERT INTO notifications (user_id, category, severity, title, message, action_url, created_by)
       VALUES (?, 'ATTENDANCE_ALERT', 'WARNING', ?, ?, '/insights', ?)`,
      [
        student.user_id,
        'Guardian attendance shortage notice issued',
        `Administration generated an attendance shortage notice (${overallPct}%) for your parent/guardian.`,
        req.user.id
      ]
    );

    await writeAudit(conn, req, {
      action: 'GUARDIAN_NOTICE_GENERATED',
      entityType: 'GUARDIAN_NOTICE',
      entityId: inserted.insertId,
      summary: `Generated shortage notice for ${student.student_name} (${overallPct}%)`
    });

    await conn.commit();
    res.status(201).json({
      id: inserted.insertId,
      ...doc,
      message: 'Shortage notice generated and logged.'
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

module.exports = router;
