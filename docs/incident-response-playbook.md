# Security and Service Incident Response Playbook

This playbook provides an operational starting point. Adapt contact details, legal obligations, and escalation times to the institution before production use.

## 1. Detect and record
Capture the time (UTC), reporter, affected environment, observed symptoms, relevant request IDs, and immediate business impact. Preserve logs and evidence; do not include passwords, tokens, or unnecessary student details in incident notes.

## 2. Triage severity
- **Critical:** suspected exposure of student records, privileged account takeover, or broad service compromise.
- **High:** multiple users affected, suspected unauthorized attendance changes, or repeated authentication abuse.
- **Medium:** isolated account or workflow disruption without evidence of broader access.
- **Low:** cosmetic issue or a contained failure with a safe workaround.

## 3. Contain
Use approved operational access to disable compromised accounts, revoke affected sessions or rotate signing secrets when appropriate, restrict exposed endpoints, and isolate affected infrastructure. Record each action and its approver. Avoid destructive cleanup before evidence is preserved.

## 4. Investigate
Review authentication events, administrative changes, deployment history, database access, and relevant application errors. Establish the affected time window and records. Distinguish confirmed facts from hypotheses.

## 5. Recover
Patch the root cause, restore from a verified backup if required, rotate credentials, and validate database integrity. Run backend tests and frontend production build; verify health, login, role access, and attendance workflows before reopening service.

## 6. Communicate and learn
Notify institutional stakeholders through approved channels. Follow applicable breach-notification requirements. Complete a post-incident review covering root cause, impact, response effectiveness, and tracked corrective actions.

## Readiness checklist
- [ ] Named incident lead and backup.
- [ ] Current escalation contacts stored securely.
- [ ] Tested backup restoration procedure.
- [ ] Documented credential and JWT-secret rotation.
- [ ] Evidence preservation and access-review process.
