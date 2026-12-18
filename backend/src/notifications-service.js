/**
 * Notification formatting, announcement validation, and low-attendance alert generation.
 */

const NOTIFICATION_CATEGORIES = Object.freeze([
  'ATTENDANCE_ALERT',
  'LEAVE_UPDATE',
  'CORRECTION_UPDATE',
  'INTERVENTION',
  'ANNOUNCEMENT',
  'TIMETABLE'
]);

const NOTIFICATION_SEVERITIES = Object.freeze(['INFO', 'WARNING', 'CRITICAL']);
const ANNOUNCEMENT_SCOPES = Object.freeze(['ALL', 'DEPARTMENT', 'CLASS']);

/**
 * Validate and normalize a single notification record.
 */
function normalizeNotificationPayload(body = {}) {
  const userId = Number(body.user_id);
  const category = String(body.category || 'ANNOUNCEMENT').trim().toUpperCase();
  const severity = String(body.severity || 'INFO').trim().toUpperCase();
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const actionUrl = typeof body.action_url === 'string' ? body.action_url.trim() : '';

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return { error: 'Valid recipient user_id is required.' };
  }
  if (!NOTIFICATION_CATEGORIES.includes(category)) {
    return { error: `Category must be one of: ${NOTIFICATION_CATEGORIES.join(', ')}.` };
  }
  if (!NOTIFICATION_SEVERITIES.includes(severity)) {
    return { error: `Severity must be one of: ${NOTIFICATION_SEVERITIES.join(', ')}.` };
  }
  if (title.length < 3 || title.length > 160) {
    return { error: 'Notification title must be 3 to 160 characters.' };
  }
  if (message.length < 5 || message.length > 1000) {
    return { error: 'Notification message must be 5 to 1000 characters.' };
  }
  if (actionUrl && (!actionUrl.startsWith('/') || actionUrl.length > 255)) {
    return { error: 'Action URL must be a relative route starting with /.' };
  }

  return {
    value: {
      userId,
      category,
      severity,
      title,
      message,
      actionUrl: actionUrl || null
    }
  };
}

/**
 * Validate a staff broadcast announcement payload.
 */
function normalizeAnnouncementPayload(body = {}) {
  const scope = String(body.scope || 'CLASS').trim().toUpperCase();
  const targetId = body.target_id === undefined || body.target_id === null || body.target_id === ''
    ? null
    : Number(body.target_id);
  const severity = String(body.severity || 'INFO').trim().toUpperCase();
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!ANNOUNCEMENT_SCOPES.includes(scope)) {
    return { error: `Announcement scope must be one of: ${ANNOUNCEMENT_SCOPES.join(', ')}.` };
  }
  if (scope !== 'ALL' && (!Number.isSafeInteger(targetId) || targetId <= 0)) {
    return { error: `Select a valid ${scope.toLowerCase()} target.` };
  }
  if (!NOTIFICATION_SEVERITIES.includes(severity)) {
    return { error: `Severity must be one of: ${NOTIFICATION_SEVERITIES.join(', ')}.` };
  }
  if (title.length < 4 || title.length > 160) {
    return { error: 'Announcement title must be 4 to 160 characters.' };
  }
  if (message.length < 10 || message.length > 1000) {
    return { error: 'Announcement message must be 10 to 1000 characters.' };
  }

  return {
    value: {
      scope,
      targetId: scope === 'ALL' ? null : targetId,
      severity,
      title,
      message
    }
  };
}

/**
 * Map a DB notification row into API format.
 */
function formatNotification(row) {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    category: row.category,
    severity: row.severity,
    title: row.title,
    message: row.message,
    actionUrl: row.action_url || null,
    isRead: Boolean(row.is_read),
    readAt: row.read_at || null,
    createdByName: row.created_by_name || 'System',
    createdAt: row.created_at
  };
}

/**
 * Compute unread counts and category breakdown from a list of notifications.
 */
function summarizeNotifications(rows = []) {
  const byCategory = {};
  for (const cat of NOTIFICATION_CATEGORIES) byCategory[cat] = 0;

  let unread = 0;
  let criticalUnread = 0;
  for (const row of rows) {
    const isRead = Boolean(row.is_read ?? row.isRead);
    if (!isRead) {
      unread += 1;
      if ((row.severity || 'INFO') === 'CRITICAL') criticalUnread += 1;
    }
    if (byCategory[row.category] !== undefined) {
      byCategory[row.category] += 1;
    }
  }

  return {
    total: rows.length,
    unread,
    criticalUnread,
    byCategory
  };
}

/**
 * Generate personalized attendance warning notifications for students below threshold.
 * Skips students who already received an unread alert for the same subject.
 */
function buildLowAttendanceAlerts(studentRows = [], existingUnreadKeys = new Set(), threshold = 75) {
  const alerts = [];
  for (const row of studentRows) {
    const conducted = Number(row.conducted || 0);
    const present = Number(row.present || 0);
    if (conducted <= 0) continue;

    const percentage = Math.round((present / conducted) * 1000) / 10;
    if (percentage >= threshold) continue;

    const userId = Number(row.user_id);
    const subjectName = row.subject_name || 'Overall';
    const dedupeKey = `${userId}:${row.subject_id || 'ALL'}`;
    if (existingUnreadKeys.has(dedupeKey)) continue;

    const severity = percentage < 65 ? 'CRITICAL' : 'WARNING';
    const needed = Math.max(0, Math.ceil((threshold * conducted / 100 - present) / (1 - threshold / 100)));

    alerts.push({
      userId,
      category: 'ATTENDANCE_ALERT',
      severity,
      title: `${severity === 'CRITICAL' ? 'Critical' : 'Low'} attendance in ${subjectName} (${percentage}%)`,
      message: `Your attendance in ${subjectName} is ${percentage}% (${present}/${conducted}). Attend at least ${needed} upcoming consecutive session${needed === 1 ? '' : 's'} to reach ${threshold}%.`,
      actionUrl: '/insights'
    });
  }
  return alerts;
}

module.exports = {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_SEVERITIES,
  ANNOUNCEMENT_SCOPES,
  normalizeNotificationPayload,
  normalizeAnnouncementPayload,
  formatNotification,
  summarizeNotifications,
  buildLowAttendanceAlerts
};
