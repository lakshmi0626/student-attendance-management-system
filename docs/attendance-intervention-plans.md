# Attendance early-warning and recovery plans

## Purpose

The early-warning workflow turns attendance trends into an actionable support process. It identifies students whose recorded attendance is below the institution's 75% target, ranks cases using multiple transparent factors, and lets faculty agree on a small set of measurable recovery actions with each student.

## Risk calculation

The dashboard reports recorded attendance only; it does not infer attendance for sessions that have not been marked. Students with no recorded sessions are excluded from risk lists. The risk score combines the gap from the 75% target, a severe gap below 60%, a recent absence streak, and repeated absences in the recent window. Scores are capped at 100 and sorted from highest risk to lowest. The score is a triage aid, not a disciplinary decision or prediction of student intent.

## Faculty workflow

1. Open Early warning from the faculty workspace.
2. Review students below the attendance target in assigned classes and subjects.
3. Inspect the risk score, attendance percentage, missed sessions, and sessions needed to return to the target.
4. Create a recovery plan with a reason, target percentage, due date, and 2–12 action items.
5. Review the student's checklist progress.
6. Complete or cancel the plan with an explanatory faculty note.

Faculty API access is restricted to class/subject assignments belonging to the authenticated faculty account. Administrators can review all plans.

## Student workflow

Students see only their own plans. They can update the completed checklist item identifiers, see the percentage of tasks completed, and read the agreed target, reason, due date, and faculty feedback. Students cannot change the plan title, target, deadline, or lifecycle status.

## API overview

- `GET /api/faculty/at-risk-students`: return at-risk students from assigned classes. Supports an optional subject filter.
- `GET /api/faculty/interventions`: list plans in the faculty member's assignment scope.
- `POST /api/faculty/interventions`: create a plan for a student in an assigned class; optional subject must also be assigned.
- `PATCH /api/faculty/interventions/:id`: change plan status and provide an outcome note.
- `GET /api/student/interventions`: list plans for the authenticated student.
- `PATCH /api/student/interventions/:id/progress`: update completed checklist item IDs for an active plan.

## Data integrity and privacy

The student identity is resolved from the authenticated session on student routes. Faculty writes verify the student and subject against faculty assignments. All query values are parameterized. A transaction locks the student row while creating a plan and prevents multiple active plans for the same student and subject. A plan is a support record and never changes attendance marks. Student lists are scoped by their own user ID and staff lists are scoped by assignment.

## Database and verification

Apply `database/migrations/2026-12-14-attendance-intervention-plans.sql` after the base schema. Run `npm test` and `npm run check` in `backend`. The unit suite covers thresholds, risk scoring, target recovery calculations, action checklist validation, progress tracking, lifecycle transitions, response mapping and risk ranking.
