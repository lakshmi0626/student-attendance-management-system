# Frontend API client

The frontend uses the shared Axios instance in `src/api.js`.

## Base URL
Set `VITE_API_URL` to the API base URL including the `/api` prefix. Local development defaults to `http://localhost:5000/api`.

Vite environment variables are included in the browser build. Never place passwords, private keys or server secrets in `VITE_` variables.

## Authentication
- The request interceptor reads the session token from `attendance_token` in local storage.
- When present, it sends the token as an Authorization Bearer header.
- A 401 response from a non-login endpoint clears the stored token and dispatches the `auth:expired` browser event.

## Error handling
Callers should handle rejected Axios promises and show a useful, non-sensitive message. Avoid logging full request configuration or authorization headers.

## Changes
Keep shared API configuration in this module rather than creating independent Axios clients with inconsistent authentication behavior. Verify login, protected requests and expired-token handling after changes.