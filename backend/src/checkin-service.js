/**
 * Timed attendance session check-in code generation, validation, and status evaluation.
 */
const crypto = require('crypto');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MIN_DURATION_MINUTES = 2;
const MAX_DURATION_MINUTES = 120;

/**
 * Generate a 6-character unambiguous uppercase check-in code.
 */
function generateCheckinCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const idx = crypto.randomInt(0, CODE_ALPHABET.length);
    code += CODE_ALPHABET[idx];
  }
  return code;
}

function isValidCalendarDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str.trim())) return false;
  const [y, m, d] = str.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Validate and normalize a faculty check-in token creation payload.
 */
function normalizeCheckinCreation(body = {}, defaultDate = new Date().toISOString().slice(0, 10)) {
  const classId = Number(body.class_id);
  const subjectId = Number(body.subject_id);
  const sessionDate = typeof body.session_date === 'string' && body.session_date.trim()
    ? body.session_date.trim()
    : defaultDate;
  const periodLabel = String(body.period_label || 'Regular').trim();
  const durationMinutes = body.duration_minutes === undefined ? 15 : Number(body.duration_minutes);
  const graceMinutes = body.grace_minutes === undefined ? 10 : Number(body.grace_minutes);
  const note = typeof body.note === 'string' ? body.note.trim() : '';

  if (!Number.isSafeInteger(classId) || classId <= 0) {
    return { error: 'Choose a valid class.' };
  }
  if (!Number.isSafeInteger(subjectId) || subjectId <= 0) {
    return { error: 'Choose a valid subject.' };
  }
  if (!isValidCalendarDate(sessionDate)) {
    return { error: 'Provide a valid session_date in YYYY-MM-DD format.' };
  }
  if (!periodLabel || periodLabel.length > 30) {
    return { error: 'Period label must be 1 to 30 characters.' };
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < MIN_DURATION_MINUTES || durationMinutes > MAX_DURATION_MINUTES) {
    return { error: `Check-in duration must be between ${MIN_DURATION_MINUTES} and ${MAX_DURATION_MINUTES} minutes.` };
  }
  if (!Number.isInteger(graceMinutes) || graceMinutes < 0 || graceMinutes > durationMinutes) {
    return { error: 'Grace minutes must be between 0 and the check-in duration.' };
  }
  if (note.length > 200) {
    return { error: 'Note cannot exceed 200 characters.' };
  }

  return {
    value: {
      classId,
      subjectId,
      sessionDate,
      periodLabel,
      durationMinutes,
      graceMinutes,
      note: note || null
    }
  };
}

/**
 * Validate a student check-in code submission.
 */
function normalizeCheckinSubmission(body = {}) {
  const tokenCode = String(body.token_code || body.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(tokenCode)) {
    return { error: 'Enter a valid 4–12 character alphanumeric check-in code.' };
  }
  return { value: { tokenCode } };
}

/**
 * Evaluate whether a token is active and whether the student earns PRESENT or LATE.
 */
function evaluateCheckinTiming(tokenRow, now = new Date()) {
  if (!tokenRow) {
    return { allowed: false, reason: 'Check-in code was not found.' };
  }
  if (tokenRow.is_closed === 1 || tokenRow.is_closed === true) {
    return { allowed: false, reason: 'This check-in session has been closed by faculty.' };
  }
  const expiresAt = new Date(tokenRow.expires_at);
  const createdAt = new Date(tokenRow.created_at);
  if (Number.isNaN(expiresAt.getTime())) {
    return { allowed: false, reason: 'Check-in expiration time is invalid.' };
  }
  if (now > expiresAt) {
    return { allowed: false, reason: 'This check-in code has expired.' };
  }

  const graceMinutes = Number(tokenRow.grace_minutes || 0);
  const graceCutoff = Number.isNaN(createdAt.getTime())
    ? expiresAt
    : new Date(createdAt.getTime() + graceMinutes * 60 * 1000);

  const status = now <= graceCutoff ? 'PRESENT' : 'LATE';
  return {
    allowed: true,
    status,
    remainingSeconds: Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000))
  };
}

/**
 * Format a DB check-in token row for faculty responses.
 */
function formatCheckinToken(row, now = new Date()) {
  const expiresAt = new Date(row.expires_at);
  const isClosed = Boolean(row.is_closed);
  const isExpired = !Number.isNaN(expiresAt.getTime()) && now > expiresAt;
  const status = isClosed ? 'CLOSED' : isExpired ? 'EXPIRED' : 'ACTIVE';

  return {
    id: Number(row.id),
    sessionId: Number(row.session_id),
    classId: Number(row.class_id),
    className: row.year_level ? `Year ${row.year_level} · ${row.section}` : undefined,
    subjectId: Number(row.subject_id),
    subjectName: row.subject_name || undefined,
    subjectCode: row.subject_code || undefined,
    sessionDate: row.session_date,
    periodLabel: row.period_label,
    tokenCode: row.token_code,
    graceMinutes: Number(row.grace_minutes || 0),
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    note: row.note || '',
    status,
    checkedInCount: Number(row.checked_in_count || 0),
    classStrength: Number(row.class_strength || 0)
  };
}

module.exports = {
  CODE_ALPHABET,
  MIN_DURATION_MINUTES,
  MAX_DURATION_MINUTES,
  generateCheckinCode,
  normalizeCheckinCreation,
  normalizeCheckinSubmission,
  evaluateCheckinTiming,
  formatCheckinToken
};
