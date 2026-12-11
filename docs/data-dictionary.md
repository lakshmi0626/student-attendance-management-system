# Core data dictionary

| Table | Purpose | Key relationships |
|---|---|---|
| departments | Academic departments | Parent of classes, subjects, students and faculty |
| classes | Academic year, year level and section | Belongs to a department |
| subjects | Subject and semester metadata | Belongs to a department |
| users | Login identity, password hash, role and active flag | Parent of student and faculty profiles |
| students | Student roll number and class placement | References users, departments and classes |
| faculty | Employee code and department | References users and departments |
| faculty_assignments | Faculty/class/subject permissions | References faculty, classes and subjects |
| attendance_sessions | Attendance event for a class, subject, date and period | References faculty, classes and subjects |
| attendance | Student status within a session | References session, student and marking faculty |

## Integrity notes
Emails, roll numbers and employee codes are unique. Faculty assignment, attendance session and student/session attendance combinations have unique constraints. Foreign keys protect the relationships.

The SQL in `database/schema.sql` is the source of truth if this reference becomes outdated.