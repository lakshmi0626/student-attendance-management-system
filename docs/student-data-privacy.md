# Student data handling guidance

Attendance records and student profiles are personal information. Treat all real or realistic student data as confidential.

## Data minimization
- Collect only fields required for attendance and institutional workflows.
- Do not add sensitive profile fields without a documented purpose and approval.
- Keep demo accounts and seed records fictional.

## Access
- Enforce access on the API, not only in the frontend.
- Students may access only their own profile and attendance.
- Faculty access must be limited to assigned classes and subjects.
- Admin access should be granted only to authorized institutional operators.

## Credentials and logs
- Store password hashes, never plaintext passwords.
- Never log passwords, bearer tokens, session secrets or full authentication headers.
- Sanitize diagnostic examples before adding them to issues or pull requests.
- Use unique secrets per environment and rotate credentials after exposure.

## Retention and sharing
- Define an institution-approved retention period for attendance records.
- Restrict database exports and backups to authorized operators.
- Encrypt backups and control access to their storage.
- Do not use production student data in screenshots, demos, test fixtures or public repositories.

## Incident response
If data may have been exposed, restrict access, preserve relevant security logs, rotate affected credentials, notify the institution's designated security/privacy contact and follow its incident response process. This guide is not a substitute for applicable law or institutional policy.