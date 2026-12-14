# Faculty attendance analytics

## Endpoint

`GET /api/faculty/analytics`

This faculty-only endpoint summarizes attendance for the authenticated faculty member's own assigned class/subject pairs. It returns aggregate workload totals, subject-level attendance rates, and up to 20 recent sessions.

## Metrics

- **Sessions conducted:** distinct attendance sessions recorded for each assignment.
- **Attendance rate:** present records divided by all recorded attendance records, including late and absent statuses.
- **Recent sessions:** session date, period, class, subject, and status totals.
- Assignments without recorded sessions remain visible with zero counts.

The endpoint is scoped through the faculty profile and assignment relationships; it does not accept another faculty member's identifier.

## Verification

Run `npm test` and `npm run check` in `backend`. The aggregation and zero-record behavior are covered in `test/faculty-analytics.test.js`.
