# Role access boundaries

This reference summarizes the current API role areas. Middleware checks roles, and resource-specific ownership checks are also required where applicable.

| Capability | Admin | Faculty | Student |
|---|---:|---:|---:|
| View admin dashboard | Yes | No | No |
| Manage departments, classes and subjects | Yes | No | No |
| Manage student and faculty records | Yes | No | No |
| Create faculty assignments | Yes | No | No |
| View faculty assignments | No | Own assignments | No |
| List students in an assigned class | No | Assigned classes only | No |
| Submit attendance | No | Assigned class and subject | No |
| View faculty session history | No | Own sessions | No |
| View own profile | No | Not exposed as a faculty profile endpoint | Student only |
| View own attendance and summary | No | No | Own records |
| View admin reports | Yes | No | No |

## Review rules
- A valid JWT is not sufficient by itself; every protected route must enforce the intended role.
- Faculty operations must verify assignment ownership on the server.
- Student queries must be scoped to the authenticated user ID.
- Do not rely on hidden frontend navigation as an authorization boundary.
- Update this matrix whenever route permissions or resource ownership rules change.