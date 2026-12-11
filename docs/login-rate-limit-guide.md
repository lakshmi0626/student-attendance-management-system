# Login rate limiting

The Express server applies a rate limiter to `POST /api/auth/login`. The configured window is 15 minutes and the limit is 30 requests per client within that window.

## Expected behavior
Repeated login attempts may be temporarily throttled. A user who reaches the limit should wait for the window to expire before retrying. Avoid automated retry loops in clients.

## Operational considerations
- Monitor repeated authentication failures using approved, privacy-conscious operational telemetry.
- Never log submitted passwords, bearer tokens or complete authorization headers.
- For a deployment behind a reverse proxy, configure Express proxy trust only according to the actual trusted proxy topology; incorrect settings can cause client IP identification problems.
- Do not increase the limit solely to make a load test pass. Use an isolated test environment and document the test parameters.

The rate limiter is an additional control. It does not replace password hashing, account status checks, HTTPS or authorization middleware.