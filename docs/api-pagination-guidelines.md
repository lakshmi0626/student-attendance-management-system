# API Pagination and Filtering Guidelines

## Purpose
Use predictable pagination for list endpoints as student, attendance, and report records grow. This is a design standard for future endpoint changes, not a claim that every endpoint currently supports pagination.

## Request contract
- Prefer explicit `page` and `limit` query parameters for page-based endpoints.
- Require positive integers; reject malformed, negative, zero, and non-numeric values.
- Set a conservative server-side maximum page size. Never trust a client-provided unlimited limit.
- Whitelist sortable field names and sort directions; never interpolate arbitrary query strings into SQL.
- Define whether filters are optional and validate date ranges before querying.

## Response contract
Document a stable response shape containing the data array and pagination metadata such as current page, page size, total records, and total pages. Keep error response shapes consistent with the existing API conventions.

## Database considerations
Use parameterized queries. Add indexes only after inspecting real query plans and workload. For large or frequently changing datasets, evaluate cursor pagination to avoid offset-scan costs.

## Compatibility
When adding pagination to an existing endpoint, assess current frontend assumptions and preserve backwards compatibility or version the contract deliberately.

## Review checklist
- [ ] Invalid page and limit values return a clear client error.
- [ ] Maximum page size is enforced on the server.
- [ ] Sorting uses an allowlist.
- [ ] Empty and final pages behave consistently.
- [ ] Tests cover boundaries and combined filters.
