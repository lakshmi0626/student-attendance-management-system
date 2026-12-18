/**
 * Security and administrative audit trail formatting, sanitization, and CSV export.
 */

const ALLOWED_ROLES = Object.freeze(['ADMIN', 'FACULTY', 'STUDENT', 'SYSTEM']);
const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'currentpassword',
  'newpassword',
  'token',
  'authorization',
  'secret',
  'jwt_secret'
]);

/**
 * Recursively strip sensitive fields from audit metadata objects.
 */
function sanitizeMetadata(input, depth = 0) {
  if (input === null || input === undefined) return null;
  if (depth > 4) return '[TRUNCATED]';
  if (Array.isArray(input)) {
    return input.slice(0, 50).map(item => sanitizeMetadata(item, depth + 1));
  }
  if (typeof input === 'object') {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        clean[key] = '[REDACTED]';
      } else {
        clean[key] = sanitizeMetadata(value, depth + 1);
      }
    }
    return clean;
  }
  if (typeof input === 'string' && input.length > 500) {
    return input.slice(0, 500) + '...';
  }
  return input;
}

/**
 * Build a validated audit log record ready for DB insertion.
 */
function buildAuditEntry({
  actorUserId = null,
  actorRole = 'SYSTEM',
  action,
  entityType,
  entityId = null,
  summary,
  metadata = null,
  ipAddress = null
} = {}) {
  const role = ALLOWED_ROLES.includes(String(actorRole || '').toUpperCase())
    ? String(actorRole).toUpperCase()
    : 'SYSTEM';
  const cleanAction = String(action || 'UNKNOWN_ACTION').trim().toUpperCase().slice(0, 80);
  const cleanEntity = String(entityType || 'SYSTEM').trim().toUpperCase().slice(0, 60);
  const cleanSummary = String(summary || cleanAction).trim().slice(0, 300);
  const cleanId = entityId === null || entityId === undefined ? null : String(entityId).slice(0, 64);
  const cleanIp = ipAddress ? String(ipAddress).slice(0, 64) : null;
  const safeMeta = metadata ? sanitizeMetadata(metadata) : null;

  return {
    actorUserId: Number.isSafeInteger(Number(actorUserId)) && Number(actorUserId) > 0 ? Number(actorUserId) : null,
    actorRole: role,
    action: cleanAction,
    entityType: cleanEntity,
    entityId: cleanId,
    summary: cleanSummary,
    metadataJson: safeMeta ? JSON.stringify(safeMeta) : null,
    ipAddress: cleanIp
  };
}

/**
 * Validate and normalize audit log query filters.
 */
function normalizeAuditFilter(query = {}) {
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  const from = query.from ? String(query.from).trim() : '';
  const to = query.to ? String(query.to).trim() : '';
  const role = query.role ? String(query.role).trim().toUpperCase() : '';
  const action = query.action ? String(query.action).trim().toUpperCase() : '';
  const search = query.search ? String(query.search).trim().slice(0, 100) : '';
  const limitRaw = query.limit === undefined ? 100 : Number(query.limit);

  if ((from && !isoDate.test(from)) || (to && !isoDate.test(to))) {
    return { error: 'Dates must use YYYY-MM-DD format.' };
  }
  if (from && to && from > to) {
    return { error: 'Start date cannot be after end date.' };
  }
  if (role && !ALLOWED_ROLES.includes(role)) {
    return { error: `Role filter must be one of: ${ALLOWED_ROLES.join(', ')}.` };
  }
  if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 500) {
    return { error: 'Limit must be an integer between 1 and 500.' };
  }

  return {
    value: {
      from: from || null,
      to: to || null,
      role: role || null,
      action: action || null,
      search: search || null,
      limit: limitRaw
    }
  };
}

function parseJsonSafe(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Format an audit log row for API output.
 */
function formatAuditLog(row) {
  return {
    id: Number(row.id),
    actorUserId: row.actor_user_id ? Number(row.actor_user_id) : null,
    actorName: row.actor_name || 'System',
    actorEmail: row.actor_email || null,
    actorRole: row.actor_role,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id || null,
    summary: row.summary,
    metadata: parseJsonSafe(row.metadata_json),
    ipAddress: row.ip_address || null,
    createdAt: row.created_at
  };
}

/**
 * Aggregate audit log counts by role and top actions.
 */
function summarizeAuditLogs(rows = []) {
  const byRole = { ADMIN: 0, FACULTY: 0, STUDENT: 0, SYSTEM: 0 };
  const byAction = {};

  for (const row of rows) {
    const role = row.actor_role || row.actorRole || 'SYSTEM';
    if (byRole[role] !== undefined) byRole[role] += 1;
    const action = row.action || 'UNKNOWN';
    byAction[action] = (byAction[action] || 0) + 1;
  }

  const topActions = Object.entries(byAction)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([action, count]) => ({ action, count }));

  return {
    total: rows.length,
    byRole,
    topActions
  };
}

/**
 * Convert formatted audit log records into an RFC-4180 CSV string.
 */
function auditLogsToCsv(logs = []) {
  const headers = ['id', 'createdAt', 'actorName', 'actorRole', 'action', 'entityType', 'entityId', 'summary', 'ipAddress'];
  const escapeCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const lines = [
    headers.join(','),
    ...logs.map(row => headers.map(key => escapeCell(row[key])).join(','))
  ];
  return lines.join('\n');
}

module.exports = {
  ALLOWED_ROLES,
  sanitizeMetadata,
  buildAuditEntry,
  normalizeAuditFilter,
  formatAuditLog,
  summarizeAuditLogs,
  auditLogsToCsv
};
