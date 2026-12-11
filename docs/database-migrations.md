# Database schema change workflow

The repository currently provides an initial schema in `database/schema.sql`. For an existing deployment, do not blindly rerun an initial schema file as a migration.

## Before changing the schema
1. Describe the application behavior that requires the change.
2. Identify affected tables, indexes, constraints and API queries.
3. Estimate table size and whether the operation may lock production data.
4. Create and verify a restorable backup in a non-production environment.
5. Prepare forward and rollback steps.

## Migration review
- Prefer additive, backward-compatible changes where practical.
- Use explicit column types, nullability, defaults and constraint names.
- Check foreign-key behavior before adding cascading deletes.
- Add indexes based on measured query patterns, not guesswork.
- Never include real credentials or production records in migration fixtures.

## Validation
- Apply the migration to a disposable database with the same MySQL major version.
- Verify existing data remains valid.
- Run backend tests and representative role-based workflows.
- Test rollback or document why rollback requires a restore.

## Deployment
Coordinate application and schema rollout order. Record the migration identifier and outcome in the deployment log. Production execution must be performed by an authorized operator.