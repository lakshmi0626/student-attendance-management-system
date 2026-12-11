# MySQL Backup and Restore Runbook

## Scope
This runbook applies to the MySQL database used by the attendance application. Confirm the database name and credentials from the deployment environment; never commit secrets to the repository.

## Backup
Use a dedicated database account with only the privileges required for backup. A typical logical backup command is:

```bash
mysqldump --single-transaction --routines --triggers --databases "$DB_NAME" > attendance-backup.sql
```

For production, configure secure credential handling rather than placing passwords on the command line. Encrypt backups at rest and in transit, restrict access, and copy them to a separate protected location.

## Verify the backup
- Check that the command completed successfully and the file is non-empty.
- Record the backup timestamp, database version, and checksum.
- Periodically restore into an isolated staging database.
- Confirm expected tables and representative row counts after restore.

## Restore
1. Announce the maintenance window and stop application writes.
2. Preserve a copy of the current database before changing it.
3. Restore the selected backup into the intended database using approved credentials.
4. Run schema and data-integrity checks.
5. Start the backend and verify the health endpoint and authentication.
6. Test admin, faculty, and student workflows before reopening access.

Example restore command for a controlled environment:

```bash
mysql "$DB_NAME" < attendance-backup.sql
```

## Recovery objectives
The institution should define recovery point objective (maximum acceptable data loss) and recovery time objective (maximum acceptable outage). Choose backup frequency and retention based on those approved targets.

## Drill checklist
- [ ] Restore a recent backup in staging.
- [ ] Verify attendance sessions and student relationships.
- [ ] Record elapsed recovery time.
- [ ] Confirm encrypted off-site copy is readable.
- [ ] Document gaps and assign corrective actions.
