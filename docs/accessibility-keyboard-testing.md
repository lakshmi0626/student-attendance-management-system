# Keyboard Navigation Test Cases

## Purpose
Verify that core attendance workflows can be completed without a mouse. Run these checks in supported browsers with a keyboard only.

## Global checks
- Tab order follows the visual and task order.
- Every interactive element is reachable and has a visible focus indicator.
- Shift+Tab moves predictably backwards.
- Enter activates links and buttons; Space activates buttons and checkboxes where expected.
- No keyboard trap occurs in menus, dialogs, or dropdowns.
- Escape closes dismissible overlays and returns focus to the invoking control.

## Login
1. Load the sign-in page and press Tab.
2. Confirm focus reaches email, password, and submit controls in order.
3. Submit invalid data and confirm the error is announced and focus remains usable.
4. Confirm password visibility controls have an accessible name and keyboard operation.

## Faculty attendance
1. Navigate to class, subject, and date selectors.
2. Reach each student attendance control using Tab.
3. Change a status using the keyboard and verify the selected value is perceivable.
4. Submit the form and verify success or error feedback is announced.

## Student dashboard
- Navigate summary cards and attendance history.
- Confirm table headers and row content are understandable with assistive technology.
- Verify filters and export actions have meaningful names.

## Dialogs and responsive layouts
- Open each dialog using its trigger.
- Confirm focus is moved into the dialog and remains contained while open.
- Close the dialog and confirm focus returns to the trigger.
- Repeat at narrow viewport widths and browser zoom.

## Defect reporting
Record browser/version, viewport, exact keyboard sequence, expected result, actual result, and a screenshot or short recording when useful. Do not include real student personal data in evidence.
