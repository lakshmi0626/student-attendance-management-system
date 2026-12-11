# Frontend accessibility review checklist

Use this checklist when changing React screens, forms, dialogs, tables or charts.

## Navigation and structure
- [ ] Every interactive control is reachable by keyboard.
- [ ] Focus order follows the visual and task order.
- [ ] Focus indicators remain visible.
- [ ] Page headings describe the current screen and follow a logical hierarchy.
- [ ] Repeated navigation and actions have consistent labels.

## Forms and feedback
- [ ] Every input has a programmatic label.
- [ ] Required fields and validation errors are explained in text.
- [ ] Errors are associated with the relevant input.
- [ ] Success, loading and failure states are communicated without relying only on color.
- [ ] Destructive actions are clearly named and provide an opportunity to cancel where appropriate.

## Tables, charts and responsive layout
- [ ] Data tables have meaningful column headers.
- [ ] Attendance states use text or symbols in addition to color.
- [ ] Charts have an accessible text summary or equivalent data view.
- [ ] Content remains usable at narrow viewport widths and browser zoom.
- [ ] Touch targets have adequate spacing.

## Manual checks
Test keyboard-only navigation, browser zoom, a screen reader where available, and both desktop and mobile layouts. Record the browser and assistive technology used when reporting an issue.