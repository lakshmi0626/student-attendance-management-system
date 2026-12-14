# Student leave management

## Overview

The leave workflow lets students apply for a date range and lets authorized faculty or administrators review it. Leave is a separate academic record; approving a leave request does not silently rewrite attendance entries. This keeps the attendance register auditable and lets staff continue to use the existing correction workflow for attendance mistakes.

## Database setup

Run `database/migrations/2026-12-14-student-leave-requests.sql` after `database/schema.sql`. The migration creates an indexed leave-request table with foreign keys and a date-order constraint.

## Student API

- `GET /api/student/leave-requests`: list the authenticated student's requests. Supports optional `status` and `month=YYYY-MM` filters.
- `POST /api/student/leave-requests`: submit `start_date`, `end_date`, `leave_type`, and `reason`. Dates use ISO `YYYY-MM-DD`; past dates, reversed ranges, ranges longer than 30 calendar days, invalid categories and short/oversized reasons are rejected.
- `DELETE /api/student/leave-requests/:id`: cancel only the student's own PENDING request.

## Staff API

- `GET /api/staff/leave-requests`: faculty see requests from students in classes assigned to them; administrators see all requests. Supports status, month, and student search filters.
- `PATCH /api/staff/leave-requests/:id`: approve or reject a pending request. Rejection requires a note. Faculty can only review requests for students in their assigned classes; administrators can review all requests.
- `GET /api/staff/leave-calendar?month=YYYY-MM`: list approved leave periods intersecting a month, scoped to the staff member's classes unless the caller is an administrator.

## Business rules

- Student identity always comes from the authenticated account.
- A student cannot have overlapping PENDING or APPROVED requests.
- Rejected and cancelled requests do not block a new application.
- A pending request can be cancelled by its owner.
- A request can be reviewed only once.
- Review uses a row lock and a transaction to prevent concurrent decisions.
- Working-day estimates exclude Saturday and Sunday. The workflow does not assume an institution-specific holiday calendar.
- Approved leave is informational and does not change the attendance register.

## Verification

Run `npm test` and `npm run check` in `backend`. Unit tests cover date parsing, range limits, weekdays, overlap rules, request validation, review validation, status filters, response mapping, summaries and calendar selection.
