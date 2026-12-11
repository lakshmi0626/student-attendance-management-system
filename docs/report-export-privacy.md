# Report Export Privacy Controls

## Before exporting
Confirm the caller's role and scope. A valid login alone is not sufficient: faculty exports should be limited to assigned classes/subjects, and student exports should be limited to the caller's own permitted data.

## Data minimization
Export only columns required for the report purpose. Avoid including password hashes, internal tokens, private contact details, or unrelated student attributes.

## File handling
Use predictable, non-sensitive filenames. Set appropriate content types and attachment disposition. Avoid public or guessable permanent download URLs. Temporary exports should expire and be deleted according to the deployment policy.

## Spreadsheet safety
CSV and spreadsheet exports must handle untrusted cell content safely to reduce formula injection risk. Test values beginning with characters commonly interpreted as formulas by spreadsheet software.

## Audit and monitoring
Where supported, record who requested an export, the report type, time, and outcome. Do not log the exported contents or sensitive query parameters.

## Verification
- [ ] Unauthorized roles cannot export reports.
- [ ] Object-level scope is enforced.
- [ ] Only approved fields are included.
- [ ] Formula-like values are safely encoded.
- [ ] Temporary files are access-controlled and cleaned up.
