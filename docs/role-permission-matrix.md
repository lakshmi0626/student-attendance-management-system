# Role and permission matrix

This matrix describes the current route-level access policy. It is a review aid; the backend middleware and ownership checks remain authoritative.

| Capability | Admin | Faculty | Student |
|---|---:|---:|---:|
| Sign in / view own account | Yes | Yes | Yes |
| Change own password | Yes | Yes | Yes |
| View admin dashboard | Yes | No | No |
| Manage departments, classes, subjects | Yes | No | No |
| Manage student and faculty records | Yes | No | No |
| Create faculty assignments | Yes | No | No |
| View admin attendance reports | Yes | No | No |
| View own assigned classes | No | Yes | No |
| View students in an assigned class | No | Yes, assignment checked | No |
| Mark attendance | No | Yes, class and subject checked | No |
| View own attendance sessions | No | Yes | No |
| View own profile and attendance | No | No | Yes |

## Authorization invariants
- A valid JWT is required before protected route handlers run.
- Role middleware must deny requests when the role is missing or not explicitly allowed.
- Faculty class/student and attendance operations must verify the faculty-to-class/subject assignment on the server. Hiding a class in the UI is not an authorization control.
- Student queries must scope records to the authenticated user's student profile, not to a client-supplied student identifier.
- Admin-only resources must remain inaccessible to faculty and student tokens.

## Review checklist
When adding an endpoint, record its intended role, ownership rule, and expected 401/403 behavior. Add route tests for both an allowed role and a denied role. Never rely solely on frontend route guards.