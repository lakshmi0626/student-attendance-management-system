const test = require('node:test');
const assert = require('node:assert/strict');
const {
  sanitizeMetadata,
  buildAuditEntry,
  normalizeAuditFilter,
  summarizeAuditLogs,
  auditLogsToCsv
} = require('../src/audit-service');

test('sanitizes sensitive keys inside nested audit metadata', () => {
  const cleaned = sanitizeMetadata({
    email: 'admin@college.edu',
    password: 'SecretPassword123',
    nested: {
      token: 'jwt-value',
      action: 'login'
    }
  });

  assert.equal(cleaned.password, '[REDACTED]');
  assert.equal(cleaned.nested.token, '[REDACTED]');
  assert.equal(cleaned.nested.action, 'login');
});

test('builds audit entry, validates filters, summarizes and exports CSV', () => {
  const entry = buildAuditEntry({
    actorUserId: 1,
    actorRole: 'ADMIN',
    action: 'bulk_student_import',
    entityType: 'student',
    entityId: 42,
    summary: 'Imported 25 students',
    metadata: { count: 25, defaultPassword: 'keep' }
  });
  assert.equal(entry.action, 'BULK_STUDENT_IMPORT');
  assert.equal(entry.entityId, '42');

  assert.ok(normalizeAuditFilter({ from: '2026-12-20', to: '2026-12-10' }).error);
  const okFilter = normalizeAuditFilter({ role: 'admin', limit: '50' });
  assert.equal(okFilter.value.role, 'ADMIN');
  assert.equal(okFilter.value.limit, 50);

  const summary = summarizeAuditLogs([
    { actor_role: 'ADMIN', action: 'BULK_STUDENT_IMPORT' },
    { actor_role: 'FACULTY', action: 'ANNOUNCEMENT_BROADCAST' },
    { actor_role: 'ADMIN', action: 'BULK_STUDENT_IMPORT' }
  ]);
  assert.equal(summary.total, 3);
  assert.equal(summary.byRole.ADMIN, 2);
  assert.equal(summary.topActions[0].action, 'BULK_STUDENT_IMPORT');

  const csv = auditLogsToCsv([
    {
      id: 1,
      createdAt: '2026-12-18',
      actorName: 'Admin',
      actorRole: 'ADMIN',
      action: 'TEST',
      entityType: 'USER',
      entityId: '1',
      summary: 'Checked "quote"',
      ipAddress: '127.0.0.1'
    }
  ]);
  assert.match(csv, /"Checked ""quote"""/);
});
