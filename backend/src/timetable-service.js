/**
 * Timetable scheduling, conflict detection, and weekly matrix helpers.
 */

const DAYS_OF_WEEK = Object.freeze(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']);
const DAY_LABELS = Object.freeze({
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday'
});
const MIN_PERIOD = 1;
const MAX_PERIOD = 10;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/**
 * Parse HH:MM or HH:MM:SS into total minutes since midnight.
 * Returns null if invalid.
 */
function parseTimeToMinutes(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = TIME_RE.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

/**
 * Normalize time strings to HH:MM:SS for MySQL TIME columns.
 */
function normalizeTime(value) {
  if (typeof value !== 'string') return null;
  const match = TIME_RE.exec(value.trim());
  if (!match) return null;
  const sec = match[3] || '00';
  return `${match[1]}:${match[2]}:${sec}`;
}

/**
 * Map a JS Date (or YYYY-MM-DD string) to a 3-letter timetable day code, or null for Sunday.
 */
function dateToDayCode(input) {
  let date;
  if (input instanceof Date) {
    date = input;
  } else if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    date = new Date(`${input.trim()}T00:00:00.000Z`);
  } else {
    date = new Date();
  }
  if (Number.isNaN(date.getTime())) return null;
  const utcDay = input instanceof Date ? date.getDay() : date.getUTCDay();
  const map = [null, 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[utcDay] || null;
}

/**
 * Validate and normalize a timetable slot payload.
 */
function normalizeTimetableSlot(body = {}) {
  const classId = Number(body.class_id);
  const subjectId = Number(body.subject_id);
  const facultyId = Number(body.faculty_id);
  const dayOfWeek = String(body.day_of_week || '').trim().toUpperCase();
  const periodNumber = Number(body.period_number);
  const periodLabel = String(body.period_label || `Period ${periodNumber || ''}`).trim();
  const startTime = normalizeTime(body.start_time);
  const endTime = normalizeTime(body.end_time);
  const roomCode = typeof body.room_code === 'string' ? body.room_code.trim() : '';
  const isActive = body.is_active === undefined ? true : Boolean(body.is_active);

  if (!Number.isSafeInteger(classId) || classId <= 0) {
    return { error: 'Choose a valid class.' };
  }
  if (!Number.isSafeInteger(subjectId) || subjectId <= 0) {
    return { error: 'Choose a valid subject.' };
  }
  if (!Number.isSafeInteger(facultyId) || facultyId <= 0) {
    return { error: 'Choose a valid faculty member.' };
  }
  if (!DAYS_OF_WEEK.includes(dayOfWeek)) {
    return { error: `Day of week must be one of: ${DAYS_OF_WEEK.join(', ')}.` };
  }
  if (!Number.isInteger(periodNumber) || periodNumber < MIN_PERIOD || periodNumber > MAX_PERIOD) {
    return { error: `Period number must be an integer between ${MIN_PERIOD} and ${MAX_PERIOD}.` };
  }
  if (!periodLabel || periodLabel.length > 30) {
    return { error: 'Period label must be 1 to 30 characters.' };
  }
  if (!startTime || !endTime) {
    return { error: 'Provide valid start_time and end_time in HH:MM format.' };
  }
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  if (endMins <= startMins) {
    return { error: 'End time must be later than start time.' };
  }
  if (endMins - startMins < 20 || endMins - startMins > 240) {
    return { error: 'Slot duration must be between 20 and 240 minutes.' };
  }
  if (!roomCode || roomCode.length > 40) {
    return { error: 'Room code must be 1 to 40 characters.' };
  }

  return {
    value: {
      classId,
      subjectId,
      facultyId,
      dayOfWeek,
      periodNumber,
      periodLabel,
      startTime,
      endTime,
      roomCode,
      isActive
    }
  };
}

/**
 * Check whether two time ranges [startA, endA) and [startB, endB) overlap.
 */
function timesOverlap(startA, endA, startB, endB) {
  const a1 = parseTimeToMinutes(startA);
  const a2 = parseTimeToMinutes(startB);
  const b1 = parseTimeToMinutes(endA);
  const b2 = parseTimeToMinutes(endB);
  if (a1 === null || a2 === null || b1 === null || b2 === null) return false;
  return a1 < b2 && a2 < b1;
}

/**
 * Detect class, faculty, or room conflicts against existing active timetable slots.
 */
function detectSlotConflicts(candidate, existingSlots = [], ignoreId = null) {
  const conflicts = [];
  for (const slot of existingSlots) {
    if (ignoreId !== null && Number(slot.id) === Number(ignoreId)) continue;
    if (slot.is_active === 0 || slot.is_active === false) continue;
    if (String(slot.day_of_week).toUpperCase() !== candidate.dayOfWeek) continue;

    const samePeriod = Number(slot.period_number) === candidate.periodNumber;
    const overlappingTime = timesOverlap(
      candidate.startTime,
      candidate.endTime,
      String(slot.start_time),
      String(slot.end_time)
    );

    if (!samePeriod && !overlappingTime) continue;

    if (Number(slot.class_id) === candidate.classId) {
      conflicts.push({
        type: 'CLASS_CONFLICT',
        slotId: Number(slot.id),
        message: `Class already has ${slot.subject_name || 'a session'} scheduled on ${candidate.dayOfWeek} during Period ${slot.period_number}.`
      });
    }
    if (Number(slot.faculty_id) === candidate.facultyId) {
      conflicts.push({
        type: 'FACULTY_CONFLICT',
        slotId: Number(slot.id),
        message: `Faculty member is already booked on ${candidate.dayOfWeek} during Period ${slot.period_number}.`
      });
    }
    if (
      String(slot.room_code || '').trim().toLowerCase() === candidate.roomCode.toLowerCase()
    ) {
      conflicts.push({
        type: 'ROOM_CONFLICT',
        slotId: Number(slot.id),
        message: `Room ${candidate.roomCode} is already occupied on ${candidate.dayOfWeek} during Period ${slot.period_number}.`
      });
    }
  }
  return conflicts;
}

/**
 * Format a DB timetable row for API responses.
 */
function formatTimetableSlot(row) {
  return {
    id: Number(row.id),
    classId: Number(row.class_id),
    className: row.year_level ? `Year ${row.year_level} · ${row.section}` : undefined,
    departmentName: row.department_name || undefined,
    subjectId: Number(row.subject_id),
    subjectCode: row.subject_code || undefined,
    subjectName: row.subject_name || undefined,
    facultyId: Number(row.faculty_id),
    facultyName: row.faculty_name || undefined,
    dayOfWeek: row.day_of_week,
    dayLabel: DAY_LABELS[row.day_of_week] || row.day_of_week,
    periodNumber: Number(row.period_number),
    periodLabel: row.period_label,
    startTime: String(row.start_time || '').slice(0, 5),
    endTime: String(row.end_time || '').slice(0, 5),
    roomCode: row.room_code,
    isActive: Boolean(row.is_active)
  };
}

/**
 * Group slots by day of week and compute weekly teaching/class load metrics.
 */
function buildWeeklyTimetable(rows = [], todayDayCode = dateToDayCode(new Date())) {
  const formatted = rows.map(formatTimetableSlot);
  const byDay = {};
  for (const day of DAYS_OF_WEEK) {
    byDay[day] = [];
  }
  for (const slot of formatted) {
    if (byDay[slot.dayOfWeek]) {
      byDay[slot.dayOfWeek].push(slot);
    }
  }
  for (const day of DAYS_OF_WEEK) {
    byDay[day].sort((a, b) => a.periodNumber - b.periodNumber || a.startTime.localeCompare(b.startTime));
  }

  const todaySlots = todayDayCode && byDay[todayDayCode] ? byDay[todayDayCode] : [];
  const uniqueSubjects = new Set(formatted.map(s => s.subjectId));
  const uniqueClasses = new Set(formatted.map(s => s.classId));
  let totalMinutes = 0;
  for (const slot of formatted) {
    const start = parseTimeToMinutes(slot.startTime);
    const end = parseTimeToMinutes(slot.endTime);
    if (start !== null && end !== null && end > start) {
      totalMinutes += end - start;
    }
  }

  return {
    days: DAYS_OF_WEEK.map(day => ({
      code: day,
      label: DAY_LABELS[day],
      isToday: day === todayDayCode,
      slots: byDay[day]
    })),
    todayDayCode,
    todaySlots,
    summary: {
      totalSlots: formatted.length,
      subjectCount: uniqueSubjects.size,
      classCount: uniqueClasses.size,
      weeklyHours: Math.round((totalMinutes / 60) * 10) / 10
    }
  };
}

module.exports = {
  DAYS_OF_WEEK,
  DAY_LABELS,
  MIN_PERIOD,
  MAX_PERIOD,
  parseTimeToMinutes,
  normalizeTime,
  dateToDayCode,
  normalizeTimetableSlot,
  timesOverlap,
  detectSlotConflicts,
  formatTimetableSlot,
  buildWeeklyTimetable
};
