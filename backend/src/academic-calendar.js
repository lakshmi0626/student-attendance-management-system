/**
 * Academic calendar events, month view grid, and working-day calculations.
 */

const EVENT_TYPES = Object.freeze(['HOLIDAY', 'EXAM', 'EVENT', 'WORKING_SATURDAY']);
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const trimmed = value.trim();
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === trimmed;
}

function isValidMonth(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value.trim());
}

function toUtcDate(isoDate) {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function toIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Validate and normalize an academic calendar event payload.
 */
function normalizeAcademicEvent(body = {}) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const eventType = String(body.event_type || '').trim().toUpperCase();
  const startDate = typeof body.start_date === 'string' ? body.start_date.trim() : '';
  const endDate = typeof body.end_date === 'string' ? (body.end_date.trim() || startDate) : startDate;
  const departmentId = body.department_id === undefined || body.department_id === null || body.department_id === ''
    ? null
    : Number(body.department_id);
  const affectsAttendance = body.affects_attendance === undefined
    ? eventType === 'HOLIDAY' || eventType === 'WORKING_SATURDAY'
    : Boolean(body.affects_attendance);
  const description = typeof body.description === 'string' ? body.description.trim() : '';

  if (title.length < 3 || title.length > 150) {
    return { error: 'Event title must be between 3 and 150 characters.' };
  }
  if (!EVENT_TYPES.includes(eventType)) {
    return { error: `Event type must be one of: ${EVENT_TYPES.join(', ')}.` };
  }
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return { error: 'Start and end dates must use YYYY-MM-DD format.' };
  }
  if (endDate < startDate) {
    return { error: 'End date cannot be before start date.' };
  }
  const spanDays = Math.floor((toUtcDate(endDate) - toUtcDate(startDate)) / DAY_MS) + 1;
  if (spanDays > MAX_RANGE_DAYS) {
    return { error: `Event duration cannot exceed ${MAX_RANGE_DAYS} days.` };
  }
  if (departmentId !== null && (!Number.isSafeInteger(departmentId) || departmentId <= 0)) {
    return { error: 'Choose a valid department or leave blank for campus-wide.' };
  }
  if (description.length > 1000) {
    return { error: 'Description cannot exceed 1000 characters.' };
  }

  return {
    value: {
      title,
      eventType,
      startDate,
      endDate,
      departmentId,
      affectsAttendance,
      description: description || null
    }
  };
}

/**
 * Format a DB academic_events row for API responses.
 */
function formatAcademicEvent(row) {
  return {
    id: Number(row.id),
    title: row.title,
    eventType: row.event_type,
    startDate: row.start_date,
    endDate: row.end_date,
    departmentId: row.department_id === null || row.department_id === undefined ? null : Number(row.department_id),
    departmentName: row.department_name || 'All departments',
    affectsAttendance: Boolean(row.affects_attendance),
    description: row.description || '',
    createdByName: row.created_by_name || null,
    createdAt: row.created_at || null
  };
}

/**
 * Calculate working days, weekend days, holidays, and exam days between two dates.
 */
function calculateWorkingDaysSummary(fromDate, toDate, events = []) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) {
    return { error: 'Provide valid from and to dates in YYYY-MM-DD format.' };
  }
  if (toDate < fromDate) {
    return { error: 'Start date cannot be after end date.' };
  }
  const totalCalendarDays = Math.floor((toUtcDate(toDate) - toUtcDate(fromDate)) / DAY_MS) + 1;
  if (totalCalendarDays > MAX_RANGE_DAYS) {
    return { error: `Date range cannot exceed ${MAX_RANGE_DAYS} days.` };
  }

  const holidayDates = new Set();
  const workingSaturdayDates = new Set();
  const examDates = new Set();

  for (const event of events) {
    const start = event.start_date || event.startDate;
    const end = event.end_date || event.endDate;
    const type = event.event_type || event.eventType;
    const affects = event.affects_attendance !== undefined ? Boolean(event.affects_attendance) : Boolean(event.affectsAttendance);
    if (!isValidIsoDate(start) || !isValidIsoDate(end) || end < fromDate || start > toDate) continue;

    const clampedStart = start < fromDate ? fromDate : start;
    const clampedEnd = end > toDate ? toDate : end;
    for (let d = toUtcDate(clampedStart); d <= toUtcDate(clampedEnd); d = new Date(d.getTime() + DAY_MS)) {
      const iso = toIsoDate(d);
      if (type === 'HOLIDAY' && affects) holidayDates.add(iso);
      if (type === 'WORKING_SATURDAY') workingSaturdayDates.add(iso);
      if (type === 'EXAM') examDates.add(iso);
    }
  }

  let workingDays = 0;
  let weekendDays = 0;
  let holidayDays = 0;

  for (let d = toUtcDate(fromDate); d <= toUtcDate(toDate); d = new Date(d.getTime() + DAY_MS)) {
    const iso = toIsoDate(d);
    const day = d.getUTCDay();
    const isSunday = day === 0;
    const isSaturday = day === 6;

    if (isSunday) {
      weekendDays += 1;
    } else if (isSaturday && !workingSaturdayDates.has(iso)) {
      weekendDays += 1;
    } else if (holidayDates.has(iso)) {
      holidayDays += 1;
    } else {
      workingDays += 1;
    }
  }

  return {
    value: {
      fromDate,
      toDate,
      totalCalendarDays,
      workingDays,
      weekendDays,
      holidayDays,
      workingSaturdays: workingSaturdayDates.size,
      examDays: examDates.size
    }
  };
}

/**
 * Build a day-by-day array for a given YYYY-MM month with overlapping events attached.
 */
function buildMonthCalendarGrid(month, events = []) {
  if (!isValidMonth(month)) {
    return { error: 'Month must use YYYY-MM format.' };
  }
  const [year, mon] = month.split('-').map(Number);
  const firstDay = new Date(Date.UTC(year, mon - 1, 1));
  const lastDay = new Date(Date.UTC(year, mon, 0));
  const formattedEvents = events.map(formatAcademicEvent);

  const days = [];
  for (let d = new Date(firstDay); d <= lastDay; d = new Date(d.getTime() + DAY_MS)) {
    const iso = toIsoDate(d);
    const weekday = d.getUTCDay();
    const dayEvents = formattedEvents.filter(ev => ev.startDate <= iso && ev.endDate >= iso);
    days.push({
      date: iso,
      dayOfMonth: d.getUTCDate(),
      weekday,
      isWeekend: weekday === 0 || (weekday === 6 && !dayEvents.some(ev => ev.eventType === 'WORKING_SATURDAY')),
      isHoliday: dayEvents.some(ev => ev.eventType === 'HOLIDAY' && ev.affectsAttendance),
      events: dayEvents
    });
  }

  const workingSummary = calculateWorkingDaysSummary(toIsoDate(firstDay), toIsoDate(lastDay), events);

  return {
    value: {
      month,
      firstWeekday: firstDay.getUTCDay(),
      days,
      events: formattedEvents,
      summary: workingSummary.value
    }
  };
}

module.exports = {
  EVENT_TYPES,
  isValidIsoDate,
  isValidMonth,
  normalizeAcademicEvent,
  formatAcademicEvent,
  calculateWorkingDaysSummary,
  buildMonthCalendarGrid
};
