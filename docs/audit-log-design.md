# Administrative Audit Logging Design

## Purpose
Record security-relevant administrative activity so an institution can investigate unexpected changes and answer operational questions. This document is a design guide; it does not claim that an audit-log implementation is already present.

## Events to consider
- Successful and failed sign-in attempts (avoid recording passwords or tokens).
- Creation, update, deactivation, and deletion of student, faculty, class, subject, and assignment records.
- Attendance session creation and corrections.
- Report exports and privileged account changes.

## Event fields
Store an immutable event identifier, UTC timestamp, actor user ID and role, action name, target resource type and ID, outcome, request correlation ID, and a concise change summary. For updates, prefer changed field names and carefully selected before/after values rather than copying entire records.

## Data minimization
Never log passwords, password hashes, JWTs, session cookies, full request headers, or unnecessary student personal data. Sanitize user-controlled strings before writing logs to prevent log injection.

## Access and integrity
Restrict audit-log reads to explicitly authorized administrators or auditors. Application users must not be able to edit or delete historical events. Consider append-only storage and protected backups for production deployments.

## Retention and review
Set a retention period with the institution's privacy and compliance owners. Review unusual bursts of failed logins, bulk exports, attendance edits, and privilege changes. Document who performs reviews and how incidents are escalated.

## Implementation checklist
- [ ] Confirm legal and institutional retention requirements.
- [ ] Define event names and a versioned schema.
- [ ] Add tests that sensitive fields are excluded.
- [ ] Verify authorization for audit-log queries.
- [ ] Test export, backup, and retention jobs before production use.
