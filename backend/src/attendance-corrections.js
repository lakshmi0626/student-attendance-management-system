const REQUESTABLE_STATUSES = Object.freeze(['PRESENT', 'LATE']);
const REVIEW_STATUSES = Object.freeze(['APPROVED', 'REJECTED']);
const MAX_REASON_LENGTH = 500;
const MAX_REVIEW_NOTE_LENGTH = 500;

function isPositiveInteger(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0;
}

function normalizeCorrectionInput(body = {}) {
  const attendanceId = Number(body.attendance_id);
  const requestedStatus = String(body.requested_status || '').trim().toUpperCase();
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

  if (!isPositiveInteger(attendanceId)) {
    return { error: 'Choose a valid attendance record.' };
  }
  if (!REQUESTABLE_STATUSES.includes(requestedStatus)) {
    return { error: 'Requested status must be PRESENT or LATE.' };
  }
  if (reason.length < 10 || reason.length > MAX_REASON_LENGTH) {
    return { error: 'Explain the correction in 10 to 500 characters.' };
  }

  return {
    value: {
      attendanceId,
      requestedStatus,
      reason
    }
  };
}

function normalizeReviewInput(body = {}) {
  const decision = String(body.decision || '').trim().toUpperCase();
  const reviewerNote = typeof body.reviewer_note === 'string'
    ? body.reviewer_note.trim()
    : '';

  if (!REVIEW_STATUSES.includes(decision)) {
    return { error: 'Decision must be APPROVED or REJECTED.' };
  }
  if (reviewerNote.length > MAX_REVIEW_NOTE_LENGTH) {
    return { error: 'Review note cannot exceed 500 characters.' };
  }
  if (decision === 'REJECTED' && reviewerNote.length < 5) {
    return { error: 'Add a short explanation when rejecting a request.' };
  }

  return {
    value: {
      decision,
      reviewerNote: reviewerNote || null
    }
  };
}

function normalizeRequestFilter(value) {
  if (value === undefined || value === null || value === '') {
    return { value: null };
  }
  const status = String(value).trim().toUpperCase();
  if (!['PENDING', ...REVIEW_STATUSES].includes(status)) {
    return { error: 'Status filter must be PENDING, APPROVED or REJECTED.' };
  }
  return { value: status };
}

function buildCorrectionRequestSummary(row = {}) {
  return {
    id: Number(row.id),
    attendanceId: Number(row.attendance_id),
    studentId: Number(row.student_id),
    studentName: row.student_name,
    rollNumber: row.roll_number,
    subjectName: row.subject_name,
    sessionDate: row.session_date,
    periodLabel: row.period_label,
    currentStatus: row.current_status,
    requestedStatus: row.requested_status,
    reason: row.reason,
    status: row.status,
    reviewerNote: row.reviewer_note || null,
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at
  };
}

module.exports = {
  REQUESTABLE_STATUSES,
  REVIEW_STATUSES,
  MAX_REASON_LENGTH,
  MAX_REVIEW_NOTE_LENGTH,
  isPositiveInteger,
  normalizeCorrectionInput,
  normalizeReviewInput,
  normalizeRequestFilter,
  buildCorrectionRequestSummary
};
