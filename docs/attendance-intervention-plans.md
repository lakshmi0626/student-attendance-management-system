
# Attendance intervention and recovery plans

## Purpose

The intervention workflow turns attendance records into a review queue and a practical student support plan. It helps faculty identify students who may need support early, agree on achievable steps, and follow up on progress. It is not a disciplinary or automated eligibility decision.

## Risk watchlist

`GET /api/interventions/at-risk` is available to faculty and administrators.

- The default attendance threshold is 75 percent; pass `threshold` to request another value from 1 through 100.
- Results are calculated from recorded sessions, grouped by student and subject.
- Faculty results are restricted to classes in their teaching assignments.
- Students without recorded sessions are not treated as having zero attendance.
- Each row includes present, absent, late, conducted counts, attendance percentage, risk level, risk score, risk factors, and an estimated number of future present sessions required to reach the 75 percent target.
- Risk levels are based on configured attendance bands and the risk score; review underlying counts before deciding on an intervention.
- Results are capped to keep the endpoint responsive.

## Plan lifecycle

The database migration `database/migrations/2026-12-14-attendance-intervention-plans.sql` creates `attendance_intervention_plans`.

A plan stores the student, optional subject, creator account, title, reason, target percentage, deadline, ordered JSON action checklist, status, faculty outcome note, and timestamps.

Supported statuses:

| Status | Meaning |
| --- | --- |
| ACTIVE | Student and faculty are working through the action checklist. |
| COMPLETED | Faculty has recorded an outcome note and closed the plan. |
| CANCELLED | Faculty has stopped the plan. |

Only one active plan is allowed per student and subject (including an overall plan with no subject). The API checks for an existing active plan before insertion.

## API endpoints

### Faculty and administrator

- `GET /api/interventions/at-risk?threshold=75` — list students below the requested attendance threshold.
- `GET /api/interventions?status=ACTIVE` — list plans. Faculty see plans for their assigned classes; administrators see all plans.
- `POST /api/interventions` — create a plan using `student_id`, optional `subject_id`, `title`, `reason`, `target_percentage`, `due_date`, and 2–12 `action_items`.
- `PATCH /api/interventions/:id/status` — complete or cancel an active plan. Completing requires a faculty outcome note.

Faculty can create a plan only for a student in an assigned class. When a subject is selected, it must belong to the student's department and be assigned to the faculty member.

### Student, faculty and administrator

- `GET /api/interventions?status=ACTIVE` — list plans visible to the authenticated user. Students see only their own plans.
- `PATCH /api/interventions/:id/progress` — submit the checklist's `completed_item_ids`. The API validates IDs against the plan's stored action items and preserves completion timestamps.

Students can update checklist progress only for their own plans. Faculty access is limited to their assigned classes. All endpoints require authentication and role authorization.

## Validation and operational rules

- Plan titles are 5–120 characters; reasons are 10–1,000 characters.
- Targets must be between 75 and 100 percent.
- Due dates must be valid ISO dates and cannot be in the past.
- Action checklists contain 2–12 unique, non-empty items.
- Each item has a stable ID; unknown IDs cannot be marked complete.
- Progress is derived from completed checklist items, not an arbitrary percentage supplied by a client.
- Only active plans accept checklist updates.
- Completion requires a faculty note to preserve the outcome.
- Parameterized SQL is used for user-supplied values; the authenticated account determines the plan creator.

## Setup and verification

Apply the migration to the configured MySQL database after the existing schema and earlier migrations. Start the backend and frontend using the repository README instructions.

Run the backend checks:

```bash
cd backend
npm test
npm run check
```

Build the frontend:

```bash
cd frontend
npm install
npm run build
```

The automated unit tests cover attendance thresholds, risk scoring, recovery estimates, date and text validation, action item normalization, progress history, lifecycle validation, response mapping, and aggregate metrics.

## Responsible use

A low attendance percentage is a prompt for a conversation, not proof of misconduct. Faculty should check whether records are complete and discuss relevant circumstances with the student. Recovery plans should use supportive, realistic actions and be reviewed by a person. The feature does not change attendance records, calculate grades, or make automated academic decisions.
