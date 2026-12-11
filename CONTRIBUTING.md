# Contributing

Thank you for helping improve the Student Attendance Management System.

## Before starting
1. Read the README setup instructions and the API/role documentation under `docs/`.
2. Check open issues and pull requests to avoid duplicating work.
3. Keep each pull request focused on one behavior or documentation topic.

## Branch and commit workflow
Use a descriptive branch name such as `fix/student-report-filter` or `test/faculty-attendance`. Write commit messages that explain the change, for example `fix(api): reject invalid report date ranges`.

## Implementation expectations
- Preserve role checks and server-side resource ownership checks.
- Use parameterized SQL for values.
- Validate untrusted request data on the server.
- Avoid logging credentials, tokens or student personal information.
- Add or update automated tests for behavior changes.
- Update README or API docs when routes, setup or user workflows change.

## Local verification
From `backend`, run `npm run check` and `npm test`. From `frontend`, run `npm run build`. Include the actual results in the pull request; do not claim a check passed unless it was run.

## Pull request description
Include the problem, implementation summary, test commands and results, any schema/configuration changes, and screenshots for user-visible UI changes. Call out known limitations and breaking changes explicitly.

## Review
Keep changes small enough to review. Resolve feedback with follow-up commits and do not merge until required checks and approvals are complete.