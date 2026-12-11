# Role and Record Access Review Checklist

## Review every protected route
For each endpoint, record:
- Required authentication state.
- Allowed role or roles.
- Resource ownership or class-assignment checks.
- Whether the action reads, creates, updates, deletes, or exports data.
- Sensitive fields returned in the response.

## Role checks are not enough
A role check such as ADMIN, FACULTY, or STUDENT does not by itself prove that the caller may access a particular record. Verify object-level rules, for example that faculty are assigned to the class/subject they manage and students can only view their own records.

## Test cases
- Anonymous caller receives the expected authentication response.
- Authenticated user with the wrong role is denied.
- Correct role but unrelated resource is denied.
- Authorized role and assigned resource succeeds.
- Changing a path or query identifier does not bypass ownership checks.
- Bulk export and report routes enforce the same rules as detail routes.

## Review workflow
1. Enumerate routes from the backend router.
2. Map each route to its data access and authorization middleware.
3. Inspect database queries for ownership constraints.
4. Add negative and positive tests.
5. Re-run the review whenever a route or role changes.

## Evidence
Record route, expected policy, test name, and result. Use synthetic identities and data in test evidence.
