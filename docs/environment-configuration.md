# Environment configuration

Copy `backend/.env.example` to `backend/.env` for local development. Keep real environment files out of version control.

## Backend

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP listen port | `5000` |
| `DB_HOST` | MySQL host | No default; configure it |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL application user | No default; configure it |
| `DB_PASSWORD` | MySQL password | No default; configure it |
| `DB_NAME` | Database name | No default; configure it |
| `DB_POOL_LIMIT` | Maximum pool connections | `10` |
| `JWT_SECRET` | Signing secret for access tokens | No default; required for authentication |
| `JWT_EXPIRES_IN` | Token lifetime understood by jsonwebtoken | `8h` |
| `CORS_ORIGIN` | Trusted frontend origin or comma-separated origins | `http://localhost:5173` |
| `ADMIN_NAME` | Name for first administrator | `College Administrator` |
| `ADMIN_EMAIL` | Email for first administrator | `admin@college.edu` |
| `ADMIN_PASSWORD` | Password for first administrator | `Admin@12345` |

Set a unique random JWT secret of at least 32 characters. Configure a strong administrator password before the first production startup. Never commit secrets or share them in issue reports.

For multiple frontend origins, separate complete origins with commas; do not include URL paths. Use exact HTTPS origins in production.

## Frontend

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_URL` | API base URL, including the `/api` prefix | `http://localhost:5000/api` |

Vite variables are embedded during the frontend build. Rebuild the frontend after changing `VITE_API_URL`. Do not put secrets in variables prefixed with `VITE_`; browser users can inspect them.

## Deployment notes

Use a secret manager for production credentials, restrict database access to the application, and allow only trusted browser origins. See the deployment checklist for release hardening.