# API contract

All routes are mounted under `/api`. Protected routes require `Authorization: Bearer <token>`. JSON request bodies use `Content-Type: application/json`.

## Health checks
- `GET /health`: liveness check; returns HTTP 200 while the API process is serving requests.
- `GET /health/ready`: readiness check; verifies the MySQL connection and returns HTTP 200 when ready or HTTP 503 when the database is unavailable. The response does not expose connection credentials or internal database errors.

## Authentication
- `POST /auth/login`: accepts `email` and `password`; returns `token` and a minimal `user` object.
- `GET /auth/me`: returns the active account associated with the token.
- `POST /auth/change-password`: accepts `currentPassword` and `newPassword` (minimum eight characters).

## Role areas
- Admin: dashboard, departments, classes, subjects, students, faculty, assignments and reports.
- Faculty: assigned classes, students in an assigned class, attendance submission, sessions and session detail.
- Student: own profile, attendance history and subject-wise summary.

## Attendance submission
`POST /faculty/attendance` accepts `class_id`, `subject_id`, `session_date` (YYYY-MM-DD), optional `period_label`, and a non-empty `records` array. Each record contains `student_id` and a status of `PRESENT`, `ABSENT` or `LATE`. The server verifies the faculty assignment and class membership.

## Reports
Admin report endpoints accept optional `from`, `to`, `classId`, `subjectId` and `departmentId` filters. Dates use YYYY-MM-DD and the start date cannot follow the end date.

## Response conventions
Successful reads return JSON resources or arrays. Creation endpoints generally return HTTP 201. Invalid input returns 400, missing/invalid authentication returns 401, insufficient role or resource access returns 403, missing resources return 404, and duplicate records return 409. Unexpected failures return 500 with a generic server message.