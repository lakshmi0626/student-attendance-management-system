# Production Readiness Review

Do not deploy to production until each applicable gate has an owner and evidence.

## Configuration
- [ ] Production secrets are stored in an approved secret manager.
- [ ] Required environment variables are validated at startup.
- [ ] CORS origins are restricted to approved frontend domains.
- [ ] HTTPS is enforced at the edge or application gateway.

## Security
- [ ] Authentication and role/record-level authorization tests pass.
- [ ] Passwords are stored using a suitable password hash.
- [ ] Sensitive fields are excluded from logs and client errors.
- [ ] Dependency and code security checks have been reviewed.
- [ ] Administrative and export actions have appropriate controls.

## Database
- [ ] Schema migration has been reviewed and tested on a copy.
- [ ] Backup and restore drill has succeeded.
- [ ] Database account follows least privilege.
- [ ] Connection limits and capacity have been reviewed.

## Reliability and observability
- [ ] Health checks distinguish process readiness from dependency readiness.
- [ ] Errors and latency are monitored with sensitive data redacted.
- [ ] Alert ownership and escalation are documented.
- [ ] Rollback steps are tested.

## User acceptance
- [ ] Admin, faculty, and student scenarios pass.
- [ ] Accessibility and responsive behavior are reviewed.
- [ ] Support and incident contacts are ready.

## Approval
Record release identifier, environment, reviewer, date, outstanding risks, and explicit go/no-go decision.
