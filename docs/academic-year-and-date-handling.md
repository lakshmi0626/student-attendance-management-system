# Academic Year and Date Handling

## Academic year
Use one documented representation for academic years throughout forms, APIs, reports, and database records. Validate format and ensure the selected year is valid for the institution's configured calendar.

## Time zones
Store timestamps in UTC where appropriate and convert to the institution's configured time zone for display. Attendance session dates are calendar dates and should not shift unexpectedly because of browser or server time-zone differences.

## Date validation
Validate date strings strictly on the server. Reject impossible dates and malformed values rather than relying on permissive JavaScript or database parsing. For date ranges, verify that the start is not after the end and enforce any reasonable maximum range.

## Boundaries
Test leap days, month ends, year transitions, academic-year boundaries, and daylight-saving transitions if the deployment region observes them.

## Consistency
Use the same date interpretation for attendance marking, dashboard summaries, filters, and exports. Document whether report end dates are inclusive.

## Test checklist
- [ ] Invalid calendar dates are rejected.
- [ ] Date-only values remain stable across time zones.
- [ ] Academic-year formats are validated.
- [ ] Inclusive/exclusive range behavior is documented.
- [ ] Leap-day and year-boundary cases are covered.
