# Attendance calculation rules

Student subject summaries calculate attendance as PRESENT records divided by all recorded attendance records, multiplied by 100. ABSENT and LATE records are included in the denominator; LATE is not counted as PRESENT.

## Display thresholds
- GREEN: 75% or higher.
- ORANGE: 65% or higher and below 75%.
- RED: below 65%.

These are application display thresholds, not a substitute for the institution's official attendance policy.

## Examples
- 8 PRESENT, 1 ABSENT, 1 LATE = 80%.
- 6 PRESENT, 2 ABSENT, 2 LATE = 60%.
- No records = 0%.

The admin dashboard currently reports present/absent counts for today and overall present percentage. Update tests and this document together if institutional calculation rules change.