# Database backup and restore runbook

Use this runbook with an institution-approved retention schedule. Backups contain student and attendance information and must be treated as confidential records.

## Before a backup

- Confirm the backup destination is encrypted and access-controlled.
- Confirm enough disk space is available.
- Record the database server version and backup timestamp.
- Use a database account with only the privileges required for backup.
- Never write backup files into the Git repository.

## Create a logical backup

For a local MySQL installation:

```bash
mysqldump --single-transaction --routines --triggers -u backup_user -p student_attendance > student_attendance.sql
```

Protect the output file immediately. Encrypt it before transferring or storing it outside the database host. Do not put passwords directly in shell command history.

## Restore to a separate verification database

Create an isolated database and restore the dump:

```bash
mysql -u restore_user -p -e "CREATE DATABASE student_attendance_restore;"
mysql -u restore_user -p student_attendance_restore < student_attendance.sql
```

Use a separate test environment; do not overwrite production as a routine verification step.

## Verify the restore

- Confirm all expected tables exist.
- Compare row counts for users, students, faculty, sessions and attendance.
- Check representative foreign-key relationships.
- Run the backend test suite against a configured test environment.
- Record restore duration and any warnings.

## Retention and incident handling

Follow the institution's approved retention and deletion rules. Restrict restore access, log operational actions without logging personal data, and securely delete expired backup copies according to policy. If a backup is exposed, follow the institution's data-incident process.