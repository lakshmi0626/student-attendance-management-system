const DEFAULT_ATTENDANCE_TARGET = 75;
const RISK_THRESHOLDS = Object.freeze({ CRITICAL: 50, HIGH: 60, MEDIUM: 75 });
const PLAN_STATUSES = Object.freeze(['ACTIVE', 'COMPLETED', 'CANCELLED']);
const MAX_ACTION_ITEMS = 12;
const MAX_TITLE_LENGTH = 120;
const MAX_REASON_LENGTH = 1000;
const MAX_NOTE_LENGTH = 500;

function numeric(value, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function attendancePercentage(present, conducted) {
  const total = Math.max(0, numeric(conducted));
  const attended = Math.max(0, Math.min(total, numeric(present)));
  return total ? Math.round((attended / total) * 1000) / 10 : 0;
}

function classifyRisk(percentage, conducted = 1) {
  const rate = numeric(percentage);
  if (numeric(conducted) < 1) return 'INSUFFICIENT_DATA';
  if (rate < RISK_THRESHOLDS.CRITICAL) return 'CRITICAL';
  if (rate < RISK_THRESHOLDS.HIGH) return 'HIGH';
  if (rate < RISK_THRESHOLDS.MEDIUM) return 'MEDIUM';
  return 'ON_TRACK';
}

function calculateRiskScore({ percentage, conducted, recentAbsences = 0 } = {}) {
  if (numeric(conducted) < 1) return { score: 0, level: 'INSUFFICIENT_DATA', factors: [] };
  const rate = attendancePercentage(numeric(percentage) * numeric(conducted) / 100, conducted);
  let score = Math.max(0, Math.min(75, Math.round((75 - rate) * 1.4)));
  const factors = [];
  if (rate < 75) factors.push('BELOW_TARGET');
  if (rate < 60) { score += 25; factors.push('SEVERE_ATTENDANCE_GAP'); }
  if (rate < 50) { score += 15; }
  if (numeric(recentAbsences) >= 4) { score += 18; factors.push('RECENT_ABSENCE_PATTERN'); }
  score = Math.min(100, score);
  const level = score >= 75 ? 'CRITICAL' : score >= 55 ? 'HIGH' : score >= 30 ? 'MEDIUM' : score > 0 ? 'LOW' : 'ON_TRACK';
  return { score, level, factors };
}

function sessionsToTarget(present, conducted, target = DEFAULT_ATTENDANCE_TARGET) {
  const total = numeric(conducted);
  const attended = numeric(present);
  const goal = numeric(target);
  if (total <= 0 || goal <= 0 || goal >= 100 || attendancePercentage(attended, total) >= goal) return 0;
  return Math.max(0, Math.ceil((goal * total - 100 * attended) / (100 - goal)));
}

function normalizeActionItems(items) {
  if (!Array.isArray(items) || items.length < 2 || items.length > MAX_ACTION_ITEMS) {
    return { error: 'Provide between 2 and 12 action items.' };
  }
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { error: 'Each action item must be an object.' };
    }
    if (item.description !== undefined && item.description !== null && typeof item.description !== 'string') {
      return { error: 'Action item description must be text.' };
    }
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const description = typeof item.description === 'string' ? item.description.trim() : '';
    if (title.length < 3 || title.length > 120 || description.length > 300) {
      return { error: 'Each action item needs a 3–120 character title and a description under 300 characters.' };
    }
    normalized.push({
      id: normalized.length + 1,
      title,
      description,
      completed: false,
      completedAt: null
    });
  }
  const unique = new Set(normalized.map(item => item.title.toLowerCase()));
  if (unique.size !== normalized.length) return { error: 'Action item titles must be unique.' };
  return { value: normalized };
}

function normalizeIntervention(body = {}, today = new Date().toISOString().slice(0, 10)) {
  const studentId = Number(body.student_id);
  const subjectId = body.subject_id == null || body.subject_id === '' ? null : Number(body.subject_id);
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  const target = numeric(body.target_percentage, DEFAULT_ATTENDANCE_TARGET);
  const dueDate = typeof body.due_date === 'string' ? body.due_date.trim() : '';
  const items = normalizeActionItems(body.action_items);
  if (!Number.isSafeInteger(studentId) || studentId <= 0) return { error: 'Choose a valid student.' };
  if (subjectId !== null && (!Number.isSafeInteger(subjectId) || subjectId <= 0)) return { error: 'Choose a valid subject.' };
  if (title.length < 5 || title.length > MAX_TITLE_LENGTH) return { error: 'Plan title must contain 5 to 120 characters.' };
  if (reason.length < 10 || reason.length > MAX_REASON_LENGTH) return { error: 'Explain the attendance concern in 10 to 1000 characters.' };
  if (!Number.isFinite(target) || target < 75 || target > 100) return { error: 'Target attendance must be between 75 and 100 percent.' };
  if (!isIsoDate(today) || !isIsoDate(dueDate) || dueDate < today) return { error: 'Choose a valid due date that is today or later.' };
  if (items.error) return items;
  return { value: { studentId, subjectId, title, reason, targetPercentage: target, dueDate, actionItems: items.value } };
}

function normalizeProgress(body = {}, currentItems = [], timestamp = null) {
  if (!Array.isArray(body.completed_item_ids)) return { error: 'Provide completed_item_ids as an array.' };
  const ids = new Set(currentItems.map(item => Number(item.id)));
  const seen = new Set();
  for (const rawId of body.completed_item_ids) {
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id <= 0 || !ids.has(id)) {
      return { error: 'One or more action item identifiers are invalid.' };
    }
    if (seen.has(id)) {
      return { error: 'Duplicate action item identifiers are not allowed.' };
    }
    seen.add(id);
  }
  const now = timestamp || body.completed_at || new Date().toISOString();
  const actionItems = currentItems.map(item => {
    const completed = seen.has(Number(item.id));
    return {
      ...item,
      completed,
      completedAt: completed ? (item.completedAt || now) : null
    };
  });
  const completedCount = actionItems.filter(item => item.completed).length;
  return {
    value: {
      actionItems,
      completedCount,
      totalCount: actionItems.length,
      progressPercentage: actionItems.length ? Math.round(completedCount / actionItems.length * 100) : 0
    }
  };
}

function normalizePlanStatus(body = {}) {
  const status = String(body.status || '').trim().toUpperCase();
  const note = typeof body.faculty_note === 'string' ? body.faculty_note.trim() : '';
  if (!PLAN_STATUSES.includes(status)) return { error: 'Status must be ACTIVE, COMPLETED or CANCELLED.' };
  if (note.length > MAX_NOTE_LENGTH) return { error: 'Faculty note cannot exceed 500 characters.' };
  if (status === 'COMPLETED' && note.length < 5) return { error: 'Add a short outcome note before completing a plan.' };
  return { value: { status, facultyNote: note || null } };
}

function summarizePlan(row = {}) {
  let items = row.action_items;
  if (typeof items === 'string') {
    try { items = JSON.parse(items); } catch { items = []; }
  }
  if (!Array.isArray(items)) items = [];
  const completedCount = items.filter(item => item.completed).length;
  return {
    id: Number(row.id),
    studentId: Number(row.student_id),
    studentName: row.student_name || null,
    rollNumber: row.roll_number || null,
    className: row.year_level == null ? null : `Year ${row.year_level} · ${row.section}`,
    subjectId: row.subject_id == null ? null : Number(row.subject_id),
    subjectName: row.subject_name || 'Overall attendance',
    title: row.title,
    reason: row.reason,
    targetPercentage: numeric(row.target_percentage, DEFAULT_ATTENDANCE_TARGET),
    dueDate: row.due_date,
    status: row.status,
    actionItems: items,
    completedCount,
    totalCount: items.length,
    progressPercentage: items.length ? Math.round(completedCount / items.length * 100) : 0,
    facultyNote: row.faculty_note || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function summarizeRiskRows(rows = []) {
  return rows.map(row => {
    const conducted = numeric(row.conducted);
    const present = numeric(row.present);
    const percentage = attendancePercentage(present, conducted);
    const risk = calculateRiskScore({
      percentage,
      conducted,
      absenceStreak: row.absence_streak,
      recentAbsences: row.recent_absences
    });
    return {
      studentId: Number(row.student_id),
      studentName: row.student_name,
      rollNumber: row.roll_number,
      className: `Year ${row.year_level} · ${row.section}`,
      subjectId: Number(row.subject_id),
      subjectName: row.subject_name,
      conducted,
      present,
      absent: numeric(row.absent),
      late: numeric(row.late),
      percentage,
      sessionsToTarget: sessionsToTarget(present, conducted),
      ...risk
    };
  }).filter(row => row.conducted > 0 && row.level !== 'ON_TRACK')
    .sort((a, b) => b.score - a.score || a.percentage - b.percentage || a.studentName.localeCompare(b.studentName));
}

function summarizeInterventionMetrics(rows = []) {
  return rows.reduce((result, row) => {
    result.total += 1;
    if (Object.prototype.hasOwnProperty.call(result, row.status)) result[row.status] += 1;
    const plan = summarizePlan(row);
    result.completedActions += plan.completedCount;
    result.totalActions += plan.totalCount;
    if (row.status === 'ACTIVE' && isIsoDate(row.due_date) && row.due_date < new Date().toISOString().slice(0, 10)) result.overdue += 1;
    return result;
  }, { total: 0, ACTIVE: 0, COMPLETED: 0, CANCELLED: 0, overdue: 0, completedActions: 0, totalActions: 0 });
}

module.exports = {
  DEFAULT_ATTENDANCE_TARGET,
  RISK_THRESHOLDS,
  PLAN_STATUSES,
  attendancePercentage,
  classifyRisk,
  calculateRiskScore,
  sessionsToTarget,
  normalizeActionItems,
  normalizeIntervention,
  normalizeProgress,
  normalizePlanStatus,
  summarizePlan,
  summarizeRiskRows,
  summarizeInterventionMetrics
};
