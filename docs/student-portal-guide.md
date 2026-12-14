# Student portal guide

## Sign in
Use the student account issued by the institution. Never share your password or copy an authentication token into a message or support ticket.

## Profile
The profile page displays account and academic information available to the student account, including roll number, contact number, department, class and academic year.

If a displayed field is incorrect, contact the institution's designated administrator. Do not create a second account to work around incorrect profile data.

## Attendance history
Open the attendance page to review recorded sessions. Available filters include month, subject and attendance status. The API accepts month values in `YYYY-MM` format and the statuses `PRESENT`, `ABSENT` and `LATE`.

## Subject summary
The summary groups attendance by subject and reports conducted, present, absent and late counts. The displayed percentage is calculated as:

`Present / Conducted × 100`

Late entries are shown separately and are not counted as present in this calculation. The application labels percentages of at least 75% as GREEN, at least 65% as ORANGE, and lower percentages as RED.

## Questions about a record
If a session appears incorrect or missing, note the subject and date and contact the faculty member or administrator through the institution's normal process.

## Attendance forecast

Open **Attendance forecast** to model a hypothetical number of future sessions attended and missed. The planner applies the same scenario counts independently to each subject that has recorded attendance.

The page compares current and projected percentages, shows the percentage-point change, and estimates how many additional future present sessions would be needed to reach the 75% target after the scenario.

The forecast is an educational planning aid:

- It reads only the signed-in student's own recorded attendance.
- It does not create sessions, change attendance entries, or submit an attendance request.
- Future present and missed counts must be whole numbers from 0 through 50.
- A late entry remains separate and is not counted as present.
- The overall projection is weighted by the number of sessions, rather than averaging subject percentages.
- It assumes the planned scenario applies to every subject and does not know future timetables, holidays, or schedule changes.
- A projection is not a promise of future attendance or an official academic decision.

The underlying endpoint is `GET /api/student/forecast?plannedPresent=5&plannedAbsent=0`. It requires a student login and returns subject-level and weighted totals. Invalid scenario counts return HTTP 400.
