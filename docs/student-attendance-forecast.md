# Student attendance forecast

## Purpose

The forecast is a read-only planning feature for a signed-in student. It answers a practical question: if a student attends or misses a chosen number of upcoming sessions, what would their subject-wise and overall attendance percentages look like?

It does not modify attendance records or make academic eligibility decisions.

## Endpoint

`GET /api/student/forecast?plannedPresent=5&plannedAbsent=0`

- Authentication: required.
- Role: `STUDENT` only.
- Defaults: both scenario counts are zero.
- Range: each count must be a whole number from 0 to 50.
- Data scope: the student account in the verified session only.
- Historical records: sessions dated after the current date are excluded.

Invalid counts return HTTP 400 with a validation message. The endpoint does not accept a student ID, class ID, or arbitrary account selector from the client.

## Calculation rules

For each subject, the service reads the recorded conducted, present, absent, and late counts.

`actual percentage = present / conducted × 100`

`projected percentage = (present + planned present) / (conducted + planned present + planned absent) × 100`

Percentages are rounded to one decimal place. Present counts are bounded by conducted counts. Late records are reported separately and do not become present records.

The same scenario counts are applied independently to each subject. Overall percentages are computed from the combined session counts, not by taking an unweighted average of subject percentages.

## Response shape

- `targetPercentage`: the shared 75 percent planning threshold.
- `scenario`: the hypothetical present and absent counts.
- `totals`: combined actual and projected session counts, percentages, and additional sessions needed to reach the target.
- `subjects`: one row per subject with historical counts, current percentage, projected counts, projected percentage, percentage-point change, target estimate, and status.

A subject with no historical sessions remains at zero current attendance. A forecast with no historical subjects returns an empty list and zero totals rather than fabricating records.

## Frontend

The student portal exposes the planner at `/forecast`. Students can adjust the two scenario counts and recalculate. The view displays current and projected totals, subject comparisons, target estimates, and the assumptions behind the estimate.

## Verification

Run:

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

The forecast unit tests cover input boundaries, invalid values, no-record subjects, exact target boundaries, weighted totals, late-entry handling, source immutability, and repeatable scenarios.

## Limitations

The planner does not know future class schedules, holidays, timetable changes, or whether a future session will actually take place. It assumes the selected counts apply to every subject. The output is an estimate for personal planning, not an official attendance adjustment.
