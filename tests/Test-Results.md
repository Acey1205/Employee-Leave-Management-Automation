# Offline verification

Run `node tests/run-tests.cjs` from the repository root.

Environment: Node.js v22.16.0. Test run: 18 December 2026. Google services were simulated in memory; no real emails were sent.

```text
PASS Full day on a working date
PASS Weekend excluded
PASS Configured holiday excluded
PASS Weekend plus holiday contains zero working days
PASS Both half-day categories deduct 0.5 on working days
PASS Half day on holiday deducts zero
PASS Reject multi-day half day
PASS Reject reversed date range
PASS Reject unknown category
PASS Entitlement resets at employment anniversary
PASS Leap-day anniversary follows DATE overflow convention
PASS Pakistan midnight boundary
PASS Spreadsheet-local date remains calendar date
PASS Half-day clock labels remain PKT working hours
PASS Submission writes H:M formulas and queues supervisor and HR mail
PASS Duplicate trigger does not send duplicate messages
PASS GET confirmation is read-only; POST approves once
PASS Invalid token and invalid decision do not mutate records
PASS Supervisor rejection leaves entitlement unconsumed
PASS Automatic quota rejection
PASS Automatic non-working and anniversary rejection
PASS Unknown employee is rejected
PASS Approval rechecks quota against other approved requests
PASS Reminder only two calendar days before, with 3+ days original notice
PASS HTML user input is escaped
PASS OFF mode suppresses mail; LIVE rejects fictional addresses
26/26 passed
```

Workbook formulas H:M were evaluated on all ten example rows; the expected days and balances matched, and the error scan found zero matching formula errors. Form creation, actual spreadsheet formula execution after Google import, deployment settings, Google identity/access controls, real email rendering/delivery and scheduled triggers were not integration-tested. Use the setup guide for an isolated acceptance test before any live deployment.
