# Faculty workflow guide

## Before marking attendance
- Sign in with your faculty account.
- Confirm that the administrator assigned the correct class and subject.
- If a class is missing, ask an administrator to review the faculty assignment; do not use another faculty member's account.

## Marking a session
1. Open the attendance workspace.
2. Select an assigned class and subject.
3. Choose the session date and an optional period label.
4. Confirm the displayed student roster.
5. Mark each student as `PRESENT`, `ABSENT` or `LATE`.
6. Review the entries before submitting.

The API validates the calendar date, period label, student membership and faculty assignment. A request with an invalid student or status is rejected and the attendance transaction is rolled back.

## Duplicate submissions
A session is identified by class, subject, date and period label. Submitting the same session again updates the existing attendance rows rather than creating a second session. Review the roster before resubmitting.

## Review history
Use session history to review previously recorded sessions. Faculty session detail is scoped to the signed-in faculty member. Report suspected errors to an administrator using the institution's correction procedure.