# Environment Variable Reference

## Safety rules
Use the checked-in `.env.example` files as templates. Keep real `.env` files out of Git. Never place production passwords, JWT secrets, API keys, or database URLs in source code, screenshots, issue reports, or commits.

## Backend configuration
Review `backend/.env.example` for the actual supported variable names. Common configuration categories include:
- Database host, port, name, username, and password.
- JWT signing secret and token lifetime.
- Application port and runtime environment.
- CORS allowed origins.

Do not invent defaults for production. Require strong secrets and validate mandatory values at startup.

## Frontend configuration
Review `frontend/.env.example` for the actual supported variables. Public frontend variables are bundled into client assets and must never contain secrets. API base URLs are configuration, not credentials.

## Local setup
1. Copy each example file to the corresponding local `.env` file.
2. Fill in local-only values.
3. Start services using the repository setup instructions.
4. Confirm that the application fails clearly when required configuration is missing.

## Rotation
When a secret is exposed, revoke or rotate it using the deployment provider's approved process. Update dependent services and invalidate affected sessions where appropriate.

## Checklist
- [ ] Example files contain placeholders only.
- [ ] Local secret files are ignored by Git.
- [ ] Startup validates required variables.
- [ ] Frontend configuration contains no private credentials.
- [ ] Production secrets are managed outside the repository.
