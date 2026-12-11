# Database data model

The schema separates login identities from role-specific profiles.

## Core entities
- `users` stores credentials, display name, role and active state. Passwords are stored as bcrypt hashes.
- `students` links a user to a unique roll number, department and class.
- `faculty` links a user to an employee code and department.
- `departments`, `classes` and `subjects` describe the academic structure.
- `faculty_assignments` grants a faculty member responsibility for a class and subject.
- `attendance_sessions` represents a class/subject/date/period event.
- `attendance` stores one status per student per session.

## Relationships and constraints
A student and faculty profile each reference one user. Class and subject records reference a department. An assignment references a faculty profile, class and subject, and the tuple is unique. A session is unique for class, subject, date and period. Attendance is unique for student and session.

## Attendance status semantics
Allowed values are `PRESENT`, `ABSENT` and `LATE`. The application percentage currently uses present divided by conducted records; late is shown separately and is not counted as present.

## Change guidance
When changing a table, update the schema script, seed data where applicable, route queries, API documentation and tests. Review foreign-key delete behavior before changing relationships. For production deployments, use versioned migrations rather than assuming the schema script can safely be re-run as an upgrade.