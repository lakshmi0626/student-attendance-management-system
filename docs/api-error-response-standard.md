# API Error Response Standard

## Goals
API errors should be predictable for frontend handling, useful for debugging, and safe to expose to clients.

## Recommended categories
- **400 Bad Request:** malformed input or failed validation.
- **401 Unauthorized:** missing, invalid, or expired authentication.
- **403 Forbidden:** authenticated caller lacks the required permission.
- **404 Not Found:** requested resource does not exist or is intentionally undisclosed.
- **409 Conflict:** request conflicts with current resource state.
- **429 Too Many Requests:** rate limit exceeded, when rate limiting is implemented.
- **500 Internal Server Error:** unexpected server-side failure.

## Response shape
Use the application's established response convention consistently. A recommended shape is a stable machine-readable error code plus a concise human-readable message and optional field-level validation details. Do not expose stack traces, SQL statements, filesystem paths, secrets, or internal infrastructure details.

## Frontend behavior
Display actionable messages for expected client errors. For unexpected failures, show a generic message and a support/reference ID when available. Do not automatically retry non-idempotent requests without an explicit safe strategy.

## Logging
Log unexpected failures server-side with a correlation identifier. Redact credentials, authorization headers, tokens, and unnecessary student information.

## Review checklist
- [ ] Status code matches the failure category.
- [ ] Error body is stable and documented.
- [ ] Validation details identify safe field names only.
- [ ] Internal exception details are not returned to clients.
- [ ] Frontend handles empty, malformed, and unexpected error bodies.
