# Database Connection Operations Guide

## Configuration
Use environment-based configuration for database host, port, database name, and credentials. Do not commit secrets. Set connection limits based on the database capacity and the number of backend instances.

## Pool behavior
Use a managed connection pool where supported. Ensure acquired connections are released on both success and failure paths. Avoid creating a new database connection for every request without a deliberate reason.

## Timeouts and failures
Configure bounded connection and query timeouts. Handle database unavailability with safe errors and avoid returning internal connection details to clients. Do not retry non-idempotent writes blindly.

## Monitoring
Track active/idle connections, acquisition wait time, connection errors, query latency, and pool saturation. Alert on sustained exhaustion rather than isolated short spikes.

## Deployment sizing
Estimate the maximum possible connections across all application instances. Ensure the combined pool maximum remains within the database server's configured capacity, leaving room for administration and migrations.

## Verification
- [ ] Connections are released after exceptions.
- [ ] Pool limits are documented.
- [ ] Startup behavior on database outage is understood.
- [ ] Timeouts are bounded.
- [ ] Load tests do not exhaust the database.
