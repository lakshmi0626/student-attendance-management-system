# Browser compatibility matrix

The frontend is built with React and Vite. Verify the application in the browsers supported by the institution's deployment policy.

## Suggested test matrix

| Browser family | Desktop | Mobile |
|---|---|---|
| Chrome / Chromium | Current stable | Current stable on Android |
| Microsoft Edge | Current stable | Current stable where used |
| Firefox | Current stable | Current stable where used |
| Safari / WebKit | Current supported macOS release | Current supported iOS release |

## Core workflows
- [ ] Login form renders and submits.
- [ ] Role-specific navigation works after sign-in.
- [ ] Admin tables, forms and report filters remain usable.
- [ ] Faculty can select a class, subject and date and submit a roster.
- [ ] Student attendance history and summary render without horizontal overflow.
- [ ] CSV export works where supported by the browser.
- [ ] Expired or invalid authentication returns the user to a safe sign-in state.

## Responsive checks
Test at narrow phone, tablet and desktop widths. Confirm that navigation, data tables, charts and form actions remain accessible. Record exact browser version, operating system, viewport and reproduction steps for defects.