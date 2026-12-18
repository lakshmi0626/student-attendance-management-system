# Student Attendance Management System

A full-stack college attendance application built with React, Express, and MySQL.

## Requirements
- Node.js 20+
- MySQL 8+
- npm

## 1. Database setup
Create the database and tables using the included SQL script:

```bash
mysql -u root -p < database/schema.sql
```

Optionally load sample departments, classes, subjects, and demo accounts (`Demo@12345`) for local testing:

```bash
mysql -u root -p < database/seed.sql
```

Update `backend/.env` from `backend/.env.example` with your MySQL credentials and a long random `JWT_SECRET` (at least 32 characters). You can also configure `DB_POOL_LIMIT` and comma-separated `CORS_ORIGIN` values.

## 2. Start the backend
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
Backend: `http://localhost:5000`

On first startup, the API creates a default administrator if the configured admin email does not exist:
- Email: `admin@college.edu`
- Password: `Admin@12345`

Change this password immediately after first login. Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` before first startup to customize it.

## 3. Start the frontend
In another terminal:
```bash
cd frontend
npm install
npm run dev
```
Frontend: `http://localhost:5173`

## 4. Verification & tests
Run backend unit tests and syntax checks:
```bash
cd backend
npm test
npm run check
```

Build the production frontend bundle:
```bash
cd frontend
npm run build
```

## Roles and first-use workflow
1. Sign in as admin.
2. Create departments, classes, subjects, faculty, and students.
3. Create user accounts for faculty and students from their respective management forms.
4. Assign faculty to a class and subject.
5. Faculty signs in, selects the assigned class/subject/date, and marks attendance.
6. Students sign in to view their own attendance and subject-wise percentages.\n7. Students can use Attendance insights and Attendance forecast to review trends and model hypothetical future attendance without changing official records.

## Important implementation notes
- Passwords are hashed with bcrypt.
- JWT authentication is required for protected API routes.
- Role checks are enforced by middleware and resource ownership is checked for faculty attendance.
- Attendance is unique per student, session, and subject; duplicate submissions update the existing session idempotently.
- Attendance percentage uses `Present / Conducted × 100`. Late is displayed separately and does not count as Present in this calculation.
- Attendance thresholds: green >= 75%, orange >= 65%, red < 65%.
- Reports can be filtered by date range, class, subject, and department and exported as CSV from the UI.
- The API validates request bodies and uses parameterized SQL queries.

## API overview
- Auth: `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`
- Health: `GET /api/health`, `GET /api/health/ready`
- Admin: `/api/admin/dashboard`, `/api/admin/departments`, `/api/admin/classes`, `/api/admin/subjects`, `/api/admin/faculty`, `/api/admin/students`, `/api/admin/students/bulk-import`, `/api/admin/students/bulk-template`, `/api/admin/assignments`, `/api/admin/reports`, `/api/admin/reports/summary`, `/api/admin/timetable`, `/api/admin/calendar/events`, `/api/admin/exam-eligibility`, `/api/admin/exam-eligibility/override`, `/api/admin/audit-logs`, `/api/admin/audit-logs/export`, `/api/admin/notifications/scan-low-attendance`
- Faculty: `/api/faculty/assignments`, `/api/faculty/students`, `/api/faculty/attendance`, `/api/faculty/attendance/:sessionId`, `/api/faculty/sessions`, `/api/faculty/analytics`, `/api/faculty/timetable`, `/api/faculty/correction-requests`
- Student: `/api/student/profile`, `/api/student/attendance`, `/api/student/summary`, `/api/student/insights`, `/api/student/forecast`, `/api/student/forecast/scenarios`, `/api/student/timetable`, `/api/student/exam-eligibility`, `/api/student/correction-requests`, `/api/student/leave-requests`
- Shared / Staff: `/api/calendar/events`, `/api/calendar/working-days`, `/api/notifications`, `/api/notifications/read-all`, `/api/staff/announcements`, `/api/staff/leave-requests`, `/api/interventions`

## Extended features & migrations
Apply the SQL migration scripts in `database/migrations/` after `database/schema.sql`:
- `2026-12-18-timetable-schedules.sql`: Weekly timetable slots with class, faculty, and room conflict checks
- `2026-12-18-academic-calendar.sql`: Institutional holidays, exam windows, working Saturdays, and working-days calculator
- `2026-12-18-notifications.sql`: In-app notification inbox, staff class/department broadcasts, and automated low-attendance alerts
- `2026-12-18-audit-logs.sql`: Administrative audit trail with filtering and CSV export
- `2026-12-18-exam-eligibility.sql`: Hall-ticket eligibility evaluation (>=75% eligible, 65-74.9% condonation, <65% detained) and admin overrides
- `2026-12-18-qr-checkin-sessions.sql`: Timed self-service attendance check-in codes with on-time grace windows
- `2026-12-18-guardian-contacts.sql`: Parent/guardian emergency contacts and printable attendance shortage notice logs
- Bulk Student CSV Import: Dry-run validation preview and transactional student account creation
- Department & Workload Analytics (`/api/admin/analytics/departments`): Cross-department comparisons, class breakdown, and faculty coverage
- Student Streaks & Milestones (`/api/student/achievements`, `/api/faculty/class-consistency`): Attendance streaks, punctuality scores, and consistency leaderboard

## Security and deployment
Use HTTPS in production, set a unique high-entropy `JWT_SECRET`, restrict `CORS_ORIGIN`, use a least-privilege MySQL account, and never commit `.env`. This starter is suitable for local development and further institution-specific hardening; review privacy, retention, backups, and audit requirements before production deployment.
