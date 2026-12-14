# Attendance insights API

The student insights endpoint provides a server-calculated attendance overview without exposing another student's records.

## Endpoint

`GET /api/student/insights`

- Requires a valid student JWT.
- Returns aggregate totals, subject-level attendance health, the six most recent calendar months, and actionable alerts.
- Attendance health uses three bands: **CRITICAL** below 60%, **AT_RISK** from 60% to below 75%, and **ON_TRACK** at 75% or above.
- `sessionsNeededForTarget` estimates how many consecutive future sessions must be attended to reach the 75% target, assuming every future session is present.
- An absence streak counts consecutive newest recorded sessions for the same subject; a PRESENT or LATE record ends the streak.

## Example response

```json
{
  "targetPercentage": 75,
  "overall": {
    "conducted": 18,
    "present": 13,
    "absent": 4,
    "late": 1,
    "percentage": 72.2,
    "status": "AT_RISK"
  },
  "subjects": [],
  "monthlyTrend": [],
  "alerts": []
}
```

## Verification

Run `npm test` from the `backend` directory. The insight calculations are isolated in `src/attendance-insights.js` so their thresholds, recovery estimates, streak behavior, and aggregate output can be tested without a live database.
