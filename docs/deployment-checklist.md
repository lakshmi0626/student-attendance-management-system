# Production deployment checklist

This application is a starter project. Complete an institution-specific security and privacy review before using real student records.

## Secrets and identity
- [ ] Generate a unique high-entropy JWT secret and keep it in the deployment secret manager.
- [ ] Set a unique administrator password before the first production startup.
- [ ] Remove demo accounts and rotate any credentials used during development.
- [ ] Never commit `.env`, database dumps or real student data.

## Network and application
- [ ] Serve frontend and API over HTTPS.
- [ ] Set CORS to the exact trusted frontend origin(s).
- [ ] Put the API behind a maintained reverse proxy or gateway.
- [ ] Configure appropriate request size, rate limits and operational timeouts.
- [ ] Run the backend as a non-root service account.
- [ ] Keep Node.js and dependencies patched.

## Database
- [ ] Use a dedicated least-privilege database account.
- [ ] Restrict database network access to the application.
- [ ] Enable encrypted backups and test restoration.
- [ ] Define retention and deletion policies for student attendance records.
- [ ] Monitor storage, connection saturation and slow queries.

## Verification and operations
- [ ] Run backend tests and frontend production build in CI.
- [ ] Verify health checks and restart behavior.
- [ ] Centralize logs without recording passwords, tokens or unnecessary personal data.
- [ ] Define alerting, incident ownership and rollback procedure.
- [ ] Test authorization boundaries with each role before release.