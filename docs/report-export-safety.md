# Attendance report export safety

Attendance exports can contain identifiable student information. Treat downloaded CSV files as confidential.

## Before exporting
- Confirm the export is needed for an authorized academic purpose.
- Apply the narrowest available date, class, subject and department filters.
- Export only the records required.

## Storage and sharing
- Store files only in institution-approved locations.
- Do not upload exports to public drives, source control or public tickets.
- Verify recipient authorization before sharing.
- Dispose of temporary copies according to institutional policy.

## Spreadsheet formula safety
When implementing or reviewing CSV export code, consider formula injection. Values beginning with `=`, `+`, `-` or `@` may be interpreted as formulas by spreadsheet software. Use a reviewed escaping strategy and test such values.

If an export reaches an unintended recipient, follow the institution's data-incident process.