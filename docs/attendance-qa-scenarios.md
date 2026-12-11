# Attendance workflow QA scenarios

Run these scenarios in an isolated database with fictional accounts and student records.

## Valid submission
1. Sign in as faculty assigned to a class and subject.
2. Select a valid session date and period label.
3. Submit a non-empty roster containing PRESENT, ABSENT and LATE statuses.
4. Confirm the session and attendance rows are persisted.
5. Confirm the student view reflects each student's own status.

## Invalid submissions
- Submit an empty records array; expect validation failure.
- Submit an unsupported status; expect validation failure.
- Submit an impossible calendar date; expect validation failure.
- Submit a student who is not in the selected class; expect rejection.
- Submit a class/subject combination not assigned to the signed-in faculty member; expect access denial.
- Submit malformed identifiers; expect validation failure before database writes.

## Resubmission
Submit the same class, subject, date and period label again with a changed status. Confirm the existing session is reused and the student's attendance row is updated rather than duplicated.

## Evidence
For each scenario record test account role, sanitized request shape, HTTP status, expected database effect and observed result. Never attach real student data or credentials.