# MySQL application account

Do not run the application with the MySQL root account. Create a dedicated database and application user for each environment.

## Example provisioning

Run administrative SQL through a secure MySQL session and replace the example password with a unique secret:

```sql
CREATE USER 'attendance_app'@'localhost' IDENTIFIED BY 'replace-with-a-long-random-secret';
GRANT SELECT, INSERT, UPDATE, DELETE
ON student_attendance.*
TO 'attendance_app'@'localhost';
FLUSH PRIVILEGES;
```

The application uses these environment variables: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` and `DB_NAME`.

## Schema setup
Apply schema creation and future migrations using a separate deployment/administration identity. Do not grant schema-management privileges to the runtime account unless a documented operational requirement exists.

## Deployment checks
- Restrict network access to the database host.
- Use TLS for database connections where supported by the deployment.
- Store credentials in a secret manager or protected environment configuration.
- Rotate credentials through a planned deployment.
- Never commit passwords or include them in screenshots, logs or issue reports.