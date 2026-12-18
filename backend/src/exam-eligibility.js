/**
 * Exam hall-ticket eligibility rules, condonation calculations, and override validation.
 */

const ELIGIBLE_THRESHOLD = 75;
const CONDONATION_THRESHOLD = 65;
const OVERRIDE_DECISIONS = Object.freeze(['CONDONED', 'DETAINED', 'PROVISIONAL']);

function toNum(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function calcPercentage(present, conducted) {
  const total = Math.max(0, toNum(conducted));
  const attended = Math.max(0, Math.min(total, toNum(present)));
  return total ? Math.round((attended / total) * 1000) / 10 : 0;
}

function sessionsNeededForThreshold(present, conducted, target) {
  const total = Math.max(0, toNum(conducted));
  const attended = Math.max(0, Math.min(total, toNum(present)));
  if (total === 0 || calcPercentage(attended, total) >= target) return 0;
  return Math.max(0, Math.ceil((target * total / 100 - attended) / (1 - target / 100)));
}

/**
 * Determine base attendance eligibility before admin override.
 */
function classifyBaseEligibility(percentage, conducted) {
  if (toNum(conducted) <= 0) return 'NO_RECORDS';
  if (percentage >= ELIGIBLE_THRESHOLD) return 'ELIGIBLE';
  if (percentage >= CONDONATION_THRESHOLD) return 'CONDONATION_REQUIRED';
  return 'DETAINED';
}

/**
 * Evaluate a student-subject attendance row alongside any administrative override.
 */
function evaluateSubjectEligibility(row) {
  const conducted = Math.max(0, toNum(row.conducted));
  const present = Math.max(0, Math.min(conducted, toNum(row.present)));
  const absent = Math.max(0, toNum(row.absent));
  const late = Math.max(0, toNum(row.late));
  const percentage = calcPercentage(present, conducted);
  const baseStatus = classifyBaseEligibility(percentage, conducted);

  const overrideDecision = row.override_decision || row.overrideDecision || null;
  const effectiveStatus = overrideDecision || baseStatus;
  const hallTicketAllowed = effectiveStatus === 'ELIGIBLE' || effectiveStatus === 'CONDONED' || effectiveStatus === 'PROVISIONAL';

  return {
    studentId: Number(row.student_id),
    studentName: row.student_name || undefined,
    rollNumber: row.roll_number || undefined,
    classId: row.class_id ? Number(row.class_id) : undefined,
    className: row.year_level ? `Year ${row.year_level} · ${row.section}` : undefined,
    academicYear: row.academic_year || undefined,
    departmentName: row.department_name || undefined,
    subjectId: Number(row.subject_id),
    subjectCode: row.subject_code || undefined,
    subjectName: row.subject_name,
    conducted,
    present,
    absent,
    late,
    percentage,
    baseStatus,
    overrideDecision,
    overrideReason: row.override_reason || null,
    overrideBy: row.override_by_name || null,
    effectiveStatus,
    hallTicketAllowed,
    sessionsToEligible: sessionsNeededForThreshold(present, conducted, ELIGIBLE_THRESHOLD),
    sessionsToCondonation: sessionsNeededForThreshold(present, conducted, CONDONATION_THRESHOLD)
  };
}

/**
 * Validate and normalize an admin exam eligibility override request.
 */
function normalizeEligibilityOverride(body = {}) {
  const studentId = Number(body.student_id);
  const subjectId = Number(body.subject_id);
  const academicYear = typeof body.academic_year === 'string' ? body.academic_year.trim() : '';
  const decision = String(body.decision || '').trim().toUpperCase();
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

  if (!Number.isSafeInteger(studentId) || studentId <= 0) {
    return { error: 'Choose a valid student.' };
  }
  if (!Number.isSafeInteger(subjectId) || subjectId <= 0) {
    return { error: 'Choose a valid subject.' };
  }
  if (!/^\d{4}-\d{4}$/.test(academicYear)) {
    return { error: 'Academic year must use YYYY-YYYY format (for example 2026-2027).' };
  }
  if (!OVERRIDE_DECISIONS.includes(decision)) {
    return { error: `Override decision must be one of: ${OVERRIDE_DECISIONS.join(', ')}.` };
  }
  if (reason.length < 8 || reason.length > 500) {
    return { error: 'Override reason must contain 8 to 500 characters.' };
  }

  return {
    value: {
      studentId,
      subjectId,
      academicYear,
      decision,
      reason
    }
  };
}

/**
 * Summarize evaluated eligibility records for dashboards and reports.
 */
function summarizeEligibilityReport(records = []) {
  const counts = {
    total: records.length,
    eligible: 0,
    condonationRequired: 0,
    condoned: 0,
    provisional: 0,
    detained: 0,
    noRecords: 0,
    hallTicketAllowed: 0
  };

  for (const item of records) {
    if (item.hallTicketAllowed) counts.hallTicketAllowed += 1;
    switch (item.effectiveStatus) {
      case 'ELIGIBLE':
        counts.eligible += 1;
        break;
      case 'CONDONATION_REQUIRED':
        counts.condonationRequired += 1;
        break;
      case 'CONDONED':
        counts.condoned += 1;
        break;
      case 'PROVISIONAL':
        counts.provisional += 1;
        break;
      case 'DETAINED':
        counts.detained += 1;
        break;
      default:
        counts.noRecords += 1;
        break;
    }
  }

  return counts;
}

module.exports = {
  ELIGIBLE_THRESHOLD,
  CONDONATION_THRESHOLD,
  OVERRIDE_DECISIONS,
  calcPercentage,
  sessionsNeededForThreshold,
  classifyBaseEligibility,
  evaluateSubjectEligibility,
  normalizeEligibilityOverride,
  summarizeEligibilityReport
};
