# API request examples

All examples use the local API base URL `http://localhost:5000/api`. Use HTTPS in deployed environments. Do not paste real credentials or bearer tokens into public issues.

## Sign in

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@example.edu","password":"replace-with-test-password"}'
```

The response contains a bearer token and a minimal user object. Store the token only in a protected local environment while testing.

## Current account

```bash
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer YOUR_TEST_TOKEN"
```

## Change password

```bash
curl -X POST http://localhost:5000/api/auth/change-password \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TEST_TOKEN" \
  -d '{"currentPassword":"old-test-password","newPassword":"new-test-password-123"}'
```

The new password must be at least eight characters and differ from the current password.

## Filter student attendance

```bash
curl "http://localhost:5000/api/student/attendance?month=2026-12&status=PRESENT" \
  -H "Authorization: Bearer YOUR_TEST_TOKEN"
```

Use a student token for student endpoints. The API derives the student identity from the token; clients must not supply another student's user ID to retrieve records.