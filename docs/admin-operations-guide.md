# Administrator operations guide

## Initial setup
1. Confirm the database schema has been applied and the backend environment is configured.
2. Sign in with the administrator account configured through `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
3. Change the initial password immediately using the account password-change flow.
4. Create departments before classes and subjects because those records reference departments.

## Academic structure
- Create each department with its unique name and code.
- Create classes with department, year level, section and academic year.
- Create subjects with department, subject code, name and semester.
- Check the academic year and section before creating duplicate class groups.

## Accounts and assignments
- Create faculty and student accounts using institutional identifiers.
- Verify department and class placement before saving student records.
- Assign faculty to the intended class and subject combination.
- Review assignments when faculty responsibilities change.

## Daily operations
- Monitor dashboard totals and attendance trends.
- Use report date, class, subject and department filters for reviews.
- Export only the minimum report data required for an approved institutional purpose.
- Restrict access to exported files because they contain student information.

## Offboarding and access review
Disable or otherwise revoke access for accounts that should no longer use the system through an institution-approved administrative process. Review role assignments periodically. Do not share administrator credentials.