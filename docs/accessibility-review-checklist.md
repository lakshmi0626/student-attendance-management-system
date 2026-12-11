# Accessibility review checklist

Use this checklist when reviewing user-facing React screens. Test with realistic keyboard-only navigation and at least one screen reader where available.

## Keyboard operation
- [ ] Every interactive control can be reached with Tab and Shift+Tab.
- [ ] Enter and Space activate buttons and other expected controls.
- [ ] Focus order follows the visual reading order.
- [ ] Focus indicators remain visible against the page background.
- [ ] Modal or dialog flows keep focus within the dialog and return focus to the trigger when closed.

## Forms and validation
- [ ] Every input has a programmatic label.
- [ ] Required fields are identified in text, not color alone.
- [ ] Validation errors identify the field and explain how to fix it.
- [ ] Error messages are announced when they appear.
- [ ] Placeholder text is not used as the only label.

## Visual presentation
- [ ] Text and controls have sufficient contrast.
- [ ] Statuses such as PRESENT, ABSENT and LATE are conveyed with text or icons, not color alone.
- [ ] Layout remains usable at browser zoom of 200%.
- [ ] Tables and charts have meaningful headings or text alternatives.

## Verification record
Record the screen, browser, assistive technology, steps, expected behavior and observed result for each issue.