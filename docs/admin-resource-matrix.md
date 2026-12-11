# Administrator resource operation matrix

This reference summarizes the administrative resource routes implemented by the backend. All routes are mounted below `/api` and require an authenticated ADMIN role unless otherwise stated.

| Resource | List | Create | Update | Delete |
|---|---|---|---|---|
| Departments | `GET /admin/departments` | `POST /admin/departments` | `PUT /admin/departments/:id` | `DELETE /admin/departments/:id` |
| Classes | `GET /admin/classes` | `POST /admin/classes` | `PUT /admin/classes/:id` | `DELETE /admin/classes/:id` |
| Subjects | `GET /admin/subjects` | `POST /admin/subjects` | `PUT /admin/subjects/:id` | `DELETE /admin/subjects/:id` |
| Students | `GET /admin/students` | `POST /admin/students` | `PUT /admin/students/:id` | `DELETE /admin/students/:id` |
| Faculty | `GET /admin/faculty` | `POST /admin/faculty` | `PUT /admin/faculty/:id` | `DELETE /admin/faculty/:id` |
| Assignments | `GET /admin/assignments` | `POST /admin/assignments` | Review route implementation | Review route implementation |

## Operational notes
- Create departments before dependent classes and subjects.
- Create academic records with the correct department and academic year.
- Assign faculty only after the relevant faculty, class and subject records exist.
- Use the authenticated administrator account; never reuse a faculty or student token.
- A successful create operation generally returns HTTP 201. Validation errors return HTTP 400.

Check the current route implementation before relying on this matrix for a deployment because endpoint contracts can change with later commits.