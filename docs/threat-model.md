# Student Attendance Platform Threat Model

## Assets
- Student and faculty identity information.
- Attendance records and reports.
- Account credentials and authentication tokens.
- Administrative privileges and database availability.

## Trust boundaries
- Browser to backend API.
- Backend API to MySQL database.
- Faculty and student roles to administrator-only operations.
- Deployment environment to application configuration and secrets.

## Threat scenarios
1. **Credential guessing or reuse:** attackers attempt to access accounts.
2. **Broken access control:** a user changes an identifier to access another class or student's records.
3. **Injection:** untrusted input reaches SQL or command execution.
4. **Sensitive data exposure:** logs, exports, errors, or backups reveal personal data.
5. **Session/token compromise:** stolen tokens are reused.
6. **Abuse of privileged workflows:** unauthorized attendance edits or bulk exports.
7. **Availability attacks:** excessive requests exhaust application or database resources.

## Mitigation areas
- Hash passwords using a suitable password-hashing algorithm.
- Validate and authorize every sensitive operation on the server.
- Use parameterized SQL queries and input validation.
- Protect secrets and use HTTPS in deployed environments.
- Limit and monitor authentication attempts and expensive endpoints.
- Minimize personal data in logs and exports.
- Maintain protected backups and a tested recovery procedure.

## Verification
Create tests for role boundaries, object-level ownership, invalid identifiers, authentication failures, and sensitive error handling. Perform security review before production releases.

## Scope note
This is a starter threat model. Confirm actual routes, data flows, infrastructure, and institutional requirements before treating it as complete.
