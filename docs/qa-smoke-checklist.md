# End-to-end smoke test checklist

Run this checklist after installing dependencies and loading the database schema and optional seed data. Use non-production accounts and data.

## Startup
- [ ] MySQL is reachable and the `student_attendance` schema is loaded.
- [ ] Backend environment variables are configured; JWT secret is unique and sufficiently long.
- [ ] Backend starts and `GET /api/health` returns a healthy response.
- [ ] Frontend starts and the login screen loads without console errors.

## Authentication and roles
- [ ] Valid active account can sign in.
- [ ] Incorrect password and inactive account are rejected.
- [ ] Missing, malformed and expired bearer tokens are rejected on protected routes.
- [ ] Student cannot open admin or faculty endpoints.
- [ ] Faculty cannot open admin endpoints.
- [ ] Password change rejects an incorrect current password and a too-short new password.

## Admin workflow
- [ ] Create a department, class and subject.
- [ ] Create a faculty account and assign it to a class and subject.
- [ ] Create a student in the class.
- [ ] Dashboard counts and report filters return expected values.
- [ ] Duplicate unique values show a useful conflict message.

## Faculty workflow
- [ ] Faculty sees only assigned classes.
- [ ] Faculty cannot retrieve students from an unassigned class.
- [ ] Submit present, absent and late records for a valid session.
- [ ] Re-submit the same session and verify records update rather than duplicate.
- [ ] Open a saved session and verify its roster.

## Student workflow
- [ ] Student can view only their own profile and attendance.
- [ ] Month and status filters return the expected rows.
- [ ] Subject summary percentage and warning threshold are correct.

Record browser, Node.js and MySQL versions, test account role, steps, expected result and actual result for every defect.