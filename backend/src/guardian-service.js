/**
 * Guardian contact validation and attendance shortage notice generation.
 */

const RELATIONSHIPS = Object.freeze(['FATHER', 'MOTHER', 'GUARDIAN']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s-]{6,20}$/;

/**
 * Validate and normalize student guardian contact information.
 */
function normalizeGuardianContact(body = {}) {
  const guardianName = typeof body.guardian_name === 'string' ? body.guardian_name.trim() : '';
  const relationship = String(body.relationship || 'GUARDIAN').trim().toUpperCase();
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const notifyOnShortage = body.notify_on_shortage === undefined ? true : Boolean(body.notify_on_shortage);

  if (guardianName.length < 2 || guardianName.length > 150) {
    return { error: 'Guardian name must be 2 to 150 characters.' };
  }
  if (!RELATIONSHIPS.includes(relationship)) {
    return { error: `Relationship must be one of: ${RELATIONSHIPS.join(', ')}.` };
  }
  if (email && (!EMAIL_RE.test(email) || email.length > 190)) {
    return { error: 'Enter a valid guardian email address or leave it blank.' };
  }
  if (!PHONE_RE.test(phone)) {
    return { error: 'Enter a valid guardian phone number (7–20 digits).' };
  }

  return {
    value: {
      guardianName,
      relationship,
      email: email || null,
      phone,
      notifyOnShortage
    }
  };
}

/**
 * Build a formal, structured attendance shortage notice for a student's guardian.
 */
function buildShortageNoticeDocument({
  studentName,
  rollNumber,
  className,
  departmentName,
  guardianName,
  attendancePercentage,
  threshold = 75,
  present,
  conducted,
  subjects = [],
  customRemark = ''
}) {
  const pct = Number(attendancePercentage || 0);
  const gap = Math.max(0, Math.round((threshold - pct) * 10) / 10);
  const recipient = guardianName ? `Dear ${guardianName},` : 'Dear Parent / Guardian,';
  const subjectLines = subjects
    .filter(s => Number(s.percentage) < threshold)
    .map(s => `- ${s.subjectName}: ${s.percentage}% (${s.present}/${s.conducted} sessions)`);

  const noticeSubject = `Attendance Shortage Notice: ${studentName} (${rollNumber}) — ${pct}%`;
  const lines = [
    recipient,
    '',
    `This is an official academic attendance notice regarding ${studentName} (Roll No: ${rollNumber}), enrolled in ${className || 'their assigned class'}${departmentName ? ` (${departmentName})` : ''}.`,
    '',
    `Current overall attendance stands at ${pct}% (${present}/${conducted} sessions), which is ${gap} percentage points below the institutional requirement of ${threshold}%.`,
  ];

  if (subjectLines.length > 0) {
    lines.push('', 'Subjects currently below the required threshold:', ...subjectLines);
  }
  if (customRemark && customRemark.trim()) {
    lines.push('', `Faculty / Administration Remark: ${customRemark.trim()}`);
  }

  lines.push(
    '',
    'Please ensure regular attendance in all upcoming classes to remain eligible for semester examinations.',
    '',
    'Regards,',
    'Office of Academic Administration'
  );

  return {
    noticeSubject,
    noticeBody: lines.join('\n')
  };
}

/**
 * Format guardian contact row for API responses.
 */
function formatGuardianContact(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    studentId: Number(row.student_id),
    guardianName: row.guardian_name,
    relationship: row.relationship,
    email: row.email || '',
    phone: row.phone,
    notifyOnShortage: Boolean(row.notify_on_shortage),
    updatedAt: row.updated_at || null
  };
}

module.exports = {
  RELATIONSHIPS,
  normalizeGuardianContact,
  buildShortageNoticeDocument,
  formatGuardianContact
};
