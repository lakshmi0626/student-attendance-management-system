# Frontend API Client Guidelines

## Centralize requests
Use the shared API client module where available instead of duplicating base URLs, headers, and error parsing across components. Keep authentication behavior consistent.

## Request safety
Do not place secrets in frontend environment variables. Validate user input for usability, but rely on backend validation for security. Avoid logging tokens or sensitive request bodies in the browser console.

## Error handling
Handle network errors, non-success HTTP responses, and unexpected response bodies. Present concise messages and preserve enough context for support without exposing server internals.

## Async state
Show loading, success, empty, and error states. Prevent stale responses from overwriting newer filter selections. Cancel or ignore obsolete requests where appropriate.

## Data handling
Avoid unnecessary copies of student data in global state. Clear sensitive UI state on logout and when switching accounts.

## Review checklist
- [ ] Requests use the shared API client where appropriate.
- [ ] Authentication headers are not logged.
- [ ] Errors are handled consistently.
- [ ] Stale requests cannot overwrite current views.
- [ ] UI validation complements, not replaces, server validation.
