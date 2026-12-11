# Database relationship reference

| Entity | Relationship purpose |
|---|---|
| Departments | Parent grouping for classes, subjects, students and faculty |
| Classes | Belong to a department and represent an academic year/section |
| Subjects | Belong to a department and are linked to classes through assignments |
| Users | Store login identity, password hash, role and account status |
| Students | Link a student profile to a user, department and class |
| Faculty | Link a faculty profile to a user and department |
| Faculty assignments | Connect faculty to a class and subject |
| Attendance sessions | Identify class, subject, date, period and recording faculty |
| Attendance | Connect a student to a session with a status |

Foreign keys and unique constraints are the final integrity boundary. Application validation improves feedback but does not replace database constraints. Review delete behavior and migration compatibility for every schema change.