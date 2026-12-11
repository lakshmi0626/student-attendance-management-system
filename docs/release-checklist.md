# Release verification checklist

## Before release
- [ ] Review all included pull requests and confirm they are merged intentionally.
- [ ] Review configuration changes and rotate any exposed secrets.
- [ ] Confirm the release uses a supported Node.js and MySQL version.
- [ ] Confirm schema migrations and backups are prepared.
- [ ] Review changes to roles, data visibility and attendance percentage semantics.

## Automated checks
- [ ] Backend syntax check passes: `cd backend && npm run check`.
- [ ] Backend tests pass: `cd backend && npm test`.
- [ ] Frontend production build passes: `cd frontend && npm run build`.
- [ ] CI checks are green for the exact commit being released.

## Smoke checks
- [ ] API health endpoint responds.
- [ ] Admin, faculty and student sign-in workflows work.
- [ ] Role restrictions and faculty assignment ownership are enforced.
- [ ] Attendance can be recorded and viewed by the intended users.
- [ ] Reports and filters return expected data.
- [ ] No secrets or real student records are present in the release artifact.

## After release
- [ ] Verify health and error rates.
- [ ] Confirm backups are completing.
- [ ] Record release identifier, deployment time, operator and known limitations.
- [ ] Keep the rollback procedure available until the release is accepted.