# Database Index Review Guide

## Goal
Keep attendance, reporting, and role-specific list queries responsive as records grow. This guide describes a review process; it does not prescribe indexes without checking the actual schema and query plan.

## Review workflow
1. Identify a slow endpoint from measured request latency or database monitoring.
2. Capture the parameterized SQL query and representative data volume.
3. Run `EXPLAIN` (or `EXPLAIN ANALYZE` where supported) in a safe non-production environment.
4. Check whether joins and filters use selective indexes or scan large tables.
5. Propose the smallest index that supports the observed access pattern.
6. Compare query plans and timings before and after the change.

## Attendance query patterns to inspect
- Attendance rows filtered by student and joined to a session.
- Sessions filtered by date range and subject or class.
- Faculty assignments filtered by faculty, class, and subject.
- Report queries grouped by session date and attendance status.

## Index design cautions
- Index columns in an order that reflects common equality filters followed by range filters, after reviewing the query plan.
- Avoid adding duplicate or near-duplicate indexes.
- Remember that indexes increase storage and write cost.
- Confirm foreign-key requirements and existing indexes before proposing a new one.
- Use realistic data volumes; tiny seed datasets can hide performance problems.

## Validation
- [ ] Capture baseline query plan and latency.
- [ ] Confirm the index is used for the intended query.
- [ ] Measure insert/update impact on attendance writes.
- [ ] Check migration rollback or removal steps.
- [ ] Record the reason and evidence for each retained index.
