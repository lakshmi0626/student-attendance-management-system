# Performance review guide

Measure before optimizing. Use a disposable database with synthetic data at representative scale.

## Baseline
- Record endpoint response time, request volume, error rate and pool usage.
- Measure cold and warmed-up requests.
- Repeat tests and report median and tail latency.

## Query review
- Inspect query plans with MySQL `EXPLAIN`.
- Check filter and join columns for suitable indexes.
- Watch for N+1 query patterns and oversized result sets.
- Do not assume an index helps without measurement.

## Connection pool
The pool limit is configurable with `DB_POOL_LIMIT`. Tune against database capacity and measured concurrency; a larger pool is not automatically faster.

Do not run load tests against production without authorization. Document dataset size, environment, commands and results for every performance claim.