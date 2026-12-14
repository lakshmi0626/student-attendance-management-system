const LEAVE_TYPES = Object.freeze(['SICK', 'PERSONAL', 'FAMILY', 'OFFICIAL', 'OTHER']);
const LEAVE_STATUSES = Object.freeze(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']);
const REVIEW_DECISIONS = Object.freeze(['APPROVED', 'REJECTED']);
const MAX_REASON_LENGTH = 1000;
const MAX_REVIEW_NOTE_LENGTH = 500;
const MAX_LEAVE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateToUtc(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function calendarDaysBetween(startDate, endDate) {
  if (!isValidDate(startDate) || !isValidDate(endDate)) return 0;
  return Math.floor((dateToUtc(endDate) - dateToUtc(startDate)) / DAY_MS) + 1;
}

function countWorkingDays(startDate, endDate, holidays = []) {
  if (!isValidDate(startDate) || !isValidDate(endDate) || startDate > endDate) return 0;
  const holidaySet = new Set(holidays.filter(isValidDate));
  let count = 0;
  for (let date = dateToUtc(startDate); date <= dateToUtc(endDate); date = new Date(date.getTime() + DAY_MS)) {
    const weekday = date.getUTCDay();
    const key = date.toISOString().slice(0, 10);
    if (weekday !== 0 && weekday !== 6 && !holidaySet.has(key)) count += 1;
  }
  return count;
}

function normalizeLeaveApplication(body = {}, today = new Date().toISOString().slice(0, 10)) {
  const startDate = typeof body.start_date === 'string' ? body.start_date.trim() : '';
  const endDate = typeof body.end_date === 'string' ? body.end_date.trim() : '';
  const leaveType = String(body.leave_type || '').trim().toUpperCase();
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return { error: 'Use valid dates in YYYY-MM-DD format.' };
  }
  if (!isValidDate(today)) return { error: 'The server date is invalid.' };
  if (startDate < today) return { error: 'Leave cannot start in the past.' };
  if (endDate < startDate) return { error: 'End date cannot be earlier than start date.' };
  const durationDays = calendarDaysBetween(startDate, endDate);
  if (durationDays > MAX_LEAVE_DAYS) {
    return { error: `A single leave request cannot exceed ${MAX_LEAVE_DAYS} calendar days.` };
  }
  if (!LEAVE_TYPES.includes(leaveType)) {
    return { error: `Leave type must be one of: ${LEAVE_TYPES.join(', ')}.` };
  }
  if (reason.length < 10 || reason.length > MAX_REASON_LENGTH) {
    return { error: 'Reason must contain 10 to 1000 characters.' };
  }
  return { value: { startDate, endDate, leaveType, reason, durationDays } };
}

function normalizeLeaveReview(body = {}) {
  const decision = String(body.decision || '').trim().toUpperCase();
  const reviewerNote = typeof body.reviewer_note === 'string'
    ? body.reviewer_note.trim()
    : '';
  if (!REVIEW_DECISIONS.includes(decision)) {
    return { error: 'Decision must be APPROVED or REJECTED.' };
  }
  if (reviewerNote.length > MAX_REVIEW_NOTE_LENGTH) {
    return { error: 'Review note cannot exceed 500 characters.' };
  }
  if (decision === 'REJECTED' && reviewerNote.length < 5) {
    return { error: 'A rejection requires an explanation of at least 5 characters.' };
  }
  return { value: { decision, reviewerNote: reviewerNote || null } };
}

function normalizeLeaveFilter(value) {
  if (value === undefined || value === null || value === '') return { value: null };
  const status = String(value).trim().toUpperCase();
  if (!LEAVE_STATUSES.includes(status)) {
    return { error: `Status must be one of: ${LEAVE_STATUSES.join(', ')}.` };
  }
  return { value: status };
}

function rangesOverlap(leftStart, leftEnd, rightStart, rightEnd) {
  return isValidDate(leftStart) && isValidDate(leftEnd) &&
    isValidDate(rightStart) && isValidDate(rightEnd) &&
    leftStart <= rightEnd && rightStart <= leftEnd;
}

function findOverlappingLeave(existingRequests = [], startDate, endDate, ignoredId = null) {
  return existingRequests.find(request =>
    Number(request.id) !== Number(ignoredId) &&
    ['PENDING', 'APPROVED'].includes(request.status) &&
    rangesOverlap(startDate, endDate, request.start_date, request.end_date)
  ) || null;
}

function buildLeaveSummary(row = {}) {
  return {
    id: Number(row.id),
    studentId: Number(row.student_id),
    studentName: row.student_name || null,
    rollNumber: row.roll_number || null,
    className: row.year_level == null ? null : `Year ${row.year_level} · ${row.section}`,
    leaveType: row.leave_type,
    startDate: row.start_date,
    endDate: row.end_date,
    calendarDays: calendarDaysBetween(row.start_date, row.end_date),
    workingDays: row.working_days == null ? null : Number(row.working_days),
    reason: row.reason,
    status: row.status,
    reviewerName: row.reviewer_name || null,
    reviewerNote: row.reviewer_note || null,
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function summarizeLeaveRequests(rows = []) {
  return rows.reduce((summary, row) => {
    const status = row.status;
    if (Object.prototype.hasOwnProperty.call(summary, status)) {
      summary[status] += 1;
    }
    summary.total += 1;
    summary.calendarDays += calendarDaysBetween(row.start_date, row.end_date);
    return summary;
  }, { total: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0, calendarDays: 0 });
}

function buildMonthlyLeaveCalendar(rows = [], month) {
  if (!/^\d{4}-\d{2}$/.test(month || '')) return [];
  const prefix = `${month}-`;
  return rows
    .filter(row => row.status === 'APPROVED' && row.start_date < `${month}-32` && row.end_date >= prefix + '01')
    .map(row => ({
      requestId: Number(row.id),
      studentName: row.student_name || null,
      rollNumber: row.roll_number || null,
      leaveType: row.leave_type,
      startDate: row.start_date,
      endDate: row.end_date,
      status: row.status
    }));
}

module.exports = {
  LEAVE_TYPES,
  LEAVE_STATUSES,
  REVIEW_DECISIONS,
  MAX_REASON_LENGTH,
  MAX_REVIEW_NOTE_LENGTH,
  MAX_LEAVE_DAYS,
  isValidDate,
  calendarDaysBetween,
  countWorkingDays,
  normalizeLeaveApplication,
  normalizeLeaveReview,
  normalizeLeaveFilter,
  rangesOverlap,
  findOverlappingLeave,
  buildLeaveSummary,
  summarizeLeaveRequests,
  buildMonthlyLeaveCalendar
};
