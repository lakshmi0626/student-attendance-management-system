# Testing strategy

## Verification layers

### Backend
- Run `npm run check` from `backend` to parse the server, routes, middleware and database modules.
- Run `npm test` from `backend` for the Node.js test suite.
- Keep route tests isolated from production data. Stub database access and use signed test tokens with a test-only secret.
- Cover validation failures, role authorization, resource ownership, SQL parameter binding and transaction rollback paths.

### Frontend
- Run `npm run build` from `frontend` to verify the production bundle.
- Manually exercise login, logout, expired-token handling and each role's navigation.
- Verify loading, empty, success and error states for API-backed screens.

## Role-based smoke tests

1. Admin: create and edit a department, class and subject using disposable test data.
2. Admin: create faculty and student test accounts and assign faculty to a class/subject.
3. Faculty: confirm only assigned classes are available and submit a test attendance session.
4. Faculty: open session history and inspect a saved session.
5. Student: confirm profile and attendance history show only the signed-in student's data.
6. Admin: run a report with and without date filters and verify exported data.

## Data safety

Use a separate test database and synthetic identities. Never run destructive tests against production student records. Remove test data according to the environment's retention policy.

## Pull request expectations

Every behavior change should include a focused test or a documented reason why automated testing is not practical. CI success is a merge prerequisite, not a substitute for review.