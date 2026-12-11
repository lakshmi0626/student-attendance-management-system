# Attendance data flow
1. Faculty signs in and receives a JWT.
2. The frontend loads the faculty's assignments.
3. Faculty selects an assigned class and subject.
4. The client submits a date, period label and status records.
5. Authentication and assignment ownership are checked by the API.
6. Input is validated before database writes.
7. Session and attendance rows are written transactionally.
8. Student and faculty views retrieve records scoped to the authenticated account.

When changing this flow, verify identity derivation, role checks, transaction rollback, duplicate-session behavior and privacy of returned fields. Use synthetic records for tests.