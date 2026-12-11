# Database schema change checklist

Use this checklist whenever a pull request changes `database/schema.sql` or SQL assumptions in the API.

## Design
- [ ] State the user-facing or operational reason for the schema change.
- [ ] Identify affected tables, columns, indexes, constraints and route queries.
- [ ] Choose nullability and defaults deliberately.
- [ ] Check uniqueness and foreign-key behavior, including delete/update behavior.
- [ ] Consider expected row counts and query/index impact.

## Compatibility
- [ ] Explain whether existing installations need a migration.
- [ ] Avoid destructive changes without a reviewed data migration and backup plan.
- [ ] Keep seed data consistent with required columns and constraints.
- [ ] Consider whether old and new application versions can run during deployment.

## Verification
- [ ] Test a clean schema setup.
- [ ] Test the migration against a representative copy of existing data.
- [ ] Verify affected API routes and role ownership checks.
- [ ] Add regression tests for changed behavior.
- [ ] Check reports and dashboard aggregations for changed semantics.

## Release notes
Document required migration order, downtime expectations, rollback strategy and any manual operator action. The current schema script describes the initial database; production upgrades should use versioned migrations.