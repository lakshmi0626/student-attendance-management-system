# Manual Acceptance Test Plan

Use a non-production environment and synthetic accounts/data. Confirm the deployed build and database are backed up before testing destructive workflows.

## Administrator
- Sign in with a valid administrator account.
- Create or review a department, class, subject, and user according to the supported UI.
- Verify required-field and duplicate-data validation.
- Open reports with valid and invalid date filters.
- Confirm an unauthorized role cannot access administrator pages or API actions.

## Faculty
- Sign in as faculty.
- Confirm only assigned classes and subjects are available.
- Open an attendance session and mark a small synthetic class.
- Submit and reload the session to verify persistence.
- Attempt to access an unassigned class and confirm denial.

## Student
- Sign in as a student.
- Confirm the dashboard summary and attendance history load.
- Apply available filters and verify the displayed records.
- Attempt to view another student's records and confirm denial.

## Cross-cutting
- Test invalid login, expired session, and logout behavior.
- Test empty states, loading states, and API failure messages.
- Check keyboard navigation at desktop and narrow viewport widths.
- Verify no real secrets or personal data appear in logs or browser console.

## Defect record
Include build identifier, browser, role, steps, expected result, actual result, and severity. Use synthetic data in screenshots.
