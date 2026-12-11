# CORS configuration guide

The backend reads `CORS_ORIGIN` as a comma-separated list of trusted browser origins. Each value is trimmed before it is passed to the CORS middleware.

## Local development

The default frontend origin is `http://localhost:5173`. If the frontend uses another port or hostname, configure that exact origin in the backend environment.

## Multiple environments

Example:

```env
CORS_ORIGIN=https://attendance.example.edu,https://attendance-staging.example.edu
```

Use complete origins consisting of scheme, host and optional port. Do not add URL paths or trailing application routes.

## Troubleshooting
- Check the browser address bar for the exact frontend origin.
- Check that the backend environment contains that exact scheme, host and port.
- Restart the backend after changing its environment file.
- Do not use a wildcard origin as a shortcut for a credentialed production application.
- CORS is a browser policy, not an authentication or authorization mechanism; protected API routes still require valid tokens and role checks.