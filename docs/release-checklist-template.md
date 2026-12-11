# Release checklist template

## Change review
- [ ] Release pull requests reviewed and merged.
- [ ] Scope and known limitations documented.
- [ ] No secrets, tokens or real student data included.

## Verification
- [ ] Backend `npm run check` passes.
- [ ] Backend `npm test` passes.
- [ ] Frontend `npm run build` passes.
- [ ] Admin, Faculty and Student smoke tests completed with synthetic accounts.
- [ ] API and database health verified.

## Configuration and data
- [ ] Production environment variables reviewed.
- [ ] Unique JWT signing secret configured.
- [ ] CORS allowlist restricted to trusted origins.
- [ ] Backup and restore process verified.
- [ ] Schema migration and rollback plan reviewed if applicable.

## Deployment
- [ ] Deployment owner and maintenance window recorded.
- [ ] Rollback owner and trigger conditions recorded.
- [ ] Logs monitored after release.

Release version:
Deployment date:
Owner:
Rollback reference: