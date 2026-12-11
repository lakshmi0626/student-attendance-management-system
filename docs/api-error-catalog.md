# API error response reference

All API routes are mounted under `/api`. Error responses use a JSON object with a `message` field.

| Status | Meaning | Client guidance |
|---|---|---|
| 400 | Invalid input or malformed request | Correct the submitted fields or JSON body |
| 401 | Missing, invalid or expired authentication | Sign in again |
| 403 | Role or resource access is not permitted | Do not retry with a different user's data |
| 404 | Requested resource does not exist | Refresh the resource list or verify the identifier |
| 409 | Duplicate record or uniqueness conflict | Review existing records before retrying |
| 500 | Unexpected server failure | Retry only when safe; report a sanitized request context |

## Safe troubleshooting
- Keep response messages free of passwords, tokens and personal student data.
- Use server logs for diagnostic details and restrict log access.
- Do not expose SQL statements, stack traces or database connection information to browser clients.
- Treat repeated 401 responses as an authentication/session issue rather than repeatedly resubmitting credentials.

The exact message text may evolve; clients should primarily use the HTTP status and documented response shape.