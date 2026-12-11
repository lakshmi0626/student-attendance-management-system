# CSV Import Validation Safeguards

This guide applies if CSV import is supported or introduced for student, faculty, or attendance data.

## File checks
- Accept only explicitly supported text CSV formats.
- Enforce a maximum upload size and row count.
- Reject empty files, malformed encodings, and unexpected column headers.
- Do not trust the file extension or browser-provided MIME type alone.

## Row validation
Validate required fields, identifier formats, duplicate rows, foreign-key references, and allowed enumerated values. Return row-level errors with safe field names and line numbers; do not echo sensitive values unnecessarily.

## Safe processing
Parse files using a maintained CSV parser. Treat cell values as untrusted input. Prevent spreadsheet formula injection when generating downloadable CSV by safely handling values beginning with formula-triggering characters.

## Transaction behavior
Choose and document all-or-nothing or partial-import semantics. Preview the proposed changes where practical. Use database transactions or bounded batches and provide a clear summary of accepted and rejected rows.

## Authorization and privacy
Restrict imports to authorized roles. Do not allow a user to import records outside their permitted department/class scope. Delete temporary upload files after processing.

## Tests
- [ ] Oversized and malformed files are rejected.
- [ ] Missing and unknown columns are reported.
- [ ] Duplicate identifiers are handled deterministically.
- [ ] Invalid foreign keys do not create partial orphan records.
- [ ] Formula-like cell values are safe in exported reports.
