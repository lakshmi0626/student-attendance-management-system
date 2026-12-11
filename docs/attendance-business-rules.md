# Attendance Business Rules

## Session identity
An attendance record should be associated with a valid class, subject, faculty assignment, and session date. The backend must validate these relationships rather than trusting identifiers supplied by the browser.

## Status values
Use only the status values supported by the application schema and API. The UI should present status labels consistently and must not silently translate unknown values into a valid status.

## Duplicate marking
Define whether one class/subject/date can have multiple sessions. If the application allows multiple sessions, identify each session distinctly. If it does not, enforce uniqueness at the database or service layer and return a clear conflict response for duplicates.

## Corrections
Attendance corrections should require appropriate authorization and should validate the target session and student membership. Where audit logging is available, record the actor, affected record, reason, and timestamp without logging credentials.

## Percentage calculations
Document the denominator and treatment of late, excused, and cancelled sessions. Use the same rule in dashboard summaries, reports, and exports. Avoid rounding intermediate values; round only for display.

## Acceptance checks
- [ ] Invalid class, subject, student, or session identifiers are rejected.
- [ ] A student cannot be marked for a class they do not belong to.
- [ ] Faculty access is limited to assigned classes/subjects.
- [ ] Dashboard and report percentages use the same rule.
- [ ] Corrections are protected and test-covered.
