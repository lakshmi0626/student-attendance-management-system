# Runtime troubleshooting

## API does not start
- Check that Node.js 20+ is installed.
- Run `npm install` from `backend/`.
- Run `npm run check` to identify JavaScript syntax errors.
- Inspect the first startup error; database initialization must succeed before the API begins listening.

## Database connection fails
- Confirm MySQL is running and reachable from the backend host.
- Verify `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` and `DB_NAME`.
- Confirm the schema has been imported and the configured account has required privileges.
- Do not paste database passwords or full connection strings into issue reports.

## Login or protected route returns 401
- Confirm the account is active and credentials are correct.
- Ensure the client sends `Authorization: Bearer <token>`.
- Check that the API has the same JWT secret configuration across instances.
- Sign in again if the token expired or was invalidated.

## Request returns 403
A valid token does not grant every role access. Check the route's required role. Faculty endpoints additionally check assignment ownership; verify the faculty member is assigned to the requested class and subject.

## Browser CORS error
Set the backend CORS origin to the exact scheme, host and port used by the frontend. Avoid wildcard origins for authenticated production deployments.

## Frontend cannot reach API
Check `VITE_API_URL`, confirm the API health endpoint responds, and inspect browser network errors. Rebuild the frontend after changing build-time Vite environment variables.

## Reporting a defect
Include sanitized steps to reproduce, endpoint and HTTP status, expected and actual behavior, relevant application versions and logs with secrets/personal data removed.