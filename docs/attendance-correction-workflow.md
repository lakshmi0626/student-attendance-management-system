# Attendance correction requests

The correction workflow lets a student ask for an existing ABSENT entry to be reviewed. A faculty member who owns the attendance session can approve or reject the request. Approval updates the original attendance row in the same database transaction as the review decision.

## Database setup

For an existing installation, run `database/migrations/2026-12-14-attendance-correction-requests.sql` after the base schema. New installations can run the base schema followed by the migration.

## Student endpoints

### `GET /api/student/correction-requests`

Returns the signed-in student's requests, newest first. An optional `?status=PENDING`, `APPROVED`, or `REJECTED` filter is supported.

### `POST /api/student/correction-requests`

Request body:

```json
{
  "attendance_id": 42,
  "requested_status": "PRESENT",
  "reason": "I was present in the classroom."
}
```

Only an existing ABSENT record belonging to the signed-in student can be submitted. Reasons must contain 10–500 characters. A second pending request for the same attendance record is rejected.

## Faculty endpoints

### `GET /api/faculty/correction-requests`

Returns requests for attendance sessions owned by the signed-in faculty member. An optional status filter is supported.

### `PATCH /api/faculty/correction-requests/:id`

Request body:

```json
{
  "decision": "APPROVED",
  "reviewer_note": "Verified with the class register."
}
```

The decision can be APPROVED or REJECTED. Rejections require an explanation. Faculty cannot review another faculty member's session. A request can be reviewed only once. Approval and the attendance update commit together; if either operation fails, both are rolled back.

## Security and consistency

- Student identity is derived from the authenticated session, not a body parameter.
- Faculty scope is derived from the faculty profile and original attendance session.
- SQL values are parameterized.
- The review transaction locks the pending request before applying a decision.
- The original attendance record is rechecked before approval.
- The API does not permit students to change an attendance row directly.

## Verification

Run `npm test` and `npm run check` from `backend`. The pure validation and response-mapping rules are covered by `test/attendance-corrections.test.js`.
