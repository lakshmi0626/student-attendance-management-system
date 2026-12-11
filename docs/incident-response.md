# Incident response runbook

This guide is for maintainers operating a deployment of the attendance application. Follow the institution's incident policy if it is stricter.

## 1. Triage
- Record the time, affected environment and user-visible symptoms.
- Identify whether the issue affects authentication, attendance writes, reports, database availability or the frontend.
- Check application and database health without copying credentials or student records into tickets.

## 2. Contain
- If credentials or signing secrets may be exposed, restrict access and rotate affected secrets using the deployment's secret manager.
- If student data may be exposed, follow the institution's privacy and breach-notification process.
- Avoid speculative database edits. Preserve a verified backup before recovery work.

## 3. Investigate
- Review sanitized application logs, deployment changes and relevant CI runs.
- Use synthetic test accounts to reproduce the issue.
- Record commands and configuration changes so the response can be reviewed.

## 4. Recover
- Deploy a reviewed fix through the normal pull-request process.
- Verify API health, database connectivity and role-based workflows.
- Confirm attendance records and reports with authorized staff using approved procedures.

## 5. Close out
- Document root cause, impact, timeline and corrective actions.
- Track follow-up work as issues.
- Retain evidence only as long as permitted by institutional policy.

Never place passwords, tokens, database dumps or identifiable student information in public issues or pull requests.