# Setup guide

Use a new test Google account or an authorised workspace, never the original company deployment. Only fictional data should be entered during evaluation.

1. Download `demo/Employee_Leave_Demo.xlsx`. Upload it to Google Drive, open with Google Sheets, and save as a native Google Sheets file. Retain the Read Me, Employees, Holidays, Settings and Examples tabs. The Examples tab is a historical illustrative ledger, not live submissions.
2. Open Extensions > Apps Script in the new spreadsheet. Replace the default script with `src/Code.gs`. In Project Settings enable showing `appsscript.json` and copy the provided manifest. Both spreadsheet and project time zones should be Asia/Karachi.
3. Run `createLeaveForm` from the editor and accept the requested permissions. It generates the six questions in the correct order and connects a new Google Form to this spreadsheet. Find its edit and respondent URLs in the execution log. If Google Forms requires publishing, publish it with access restricted to intended testers. Do not enable automatic email collection (the form has an explicit email question).
4. Return to the spreadsheet, select the newly created Form Responses tab, then run `prepareResponseSheet` in Apps Script. It verifies the first seven columns, renames the tab to Form Responses 4, adds H:R and hides the approval-token column. Do this before submitting any test requests. If automatic header naming differs, compare the seven headers with HEADERS in Code.gs; do not reorder the form questions.
5. Deploy > New deployment > Web app. Choose execute as the owner; choose an access policy appropriate to your test workspace. Restrict access where possible. Access policies are separate from per-supervisor identity verification. Copy the deployed /exec URL (not /dev) to Settings > WEB_APP_URL. Use only your own demo URL.
6. Set MAIL_MODE to TEST and TEST_EMAIL to a mailbox you control, or leave OFF for silent ledger checks. The .invalid example addresses must never be used for actual mail delivery. TEST sends all messages solely to the test address and omits normal CCs.
7. Run `installTriggers`. Verify two installable triggers exist: onFormSubmit, From spreadsheet / On form submit; processSupervisorReminders, time-driven daily at approximately 09:00–10:00 Pakistan time. Authorise as needed. Do not manually run onFormSubmit (it needs an event). Google controls the precise execution minute.
8. Submit a test request using a fictional employee email from Employees, on a working day within one entitlement period. In TEST mode the supervisor and HR messages arrive at your own mailbox. Open the approval link, confirm, and verify status and remaining quota. Submit another request and reject it. Repeat with half-days, an invalid range, and insufficient quota. Compare with the expected rules. For reminder integration testing, submit at least three calendar days before a working leave date and inspect the daily trigger two days before the start.

## Column contract

| Columns | Role |
|---|---|
| A:G | Timestamp, leave type, from date, to date, reason, email, category; supplied by Forms |
| H:M | Name lookup, days requested, entitlement start, approved leave used, remaining balance, advisory quota/validity status; populated as formulas by onFormSubmit |
| N:Q | Supervisor decision, reserved HR approval field, final status, reminder flag |
| R | Unique approval token, hidden for convenience only; spreadsheet permissions remain essential |

The script is authoritative for validation; formulas are a transparent ledger view. The examples use bounded ranges, the live formula uses whole columns for the request ledger. Do not prefill blank live rows; formulas are added per submission. Do not rename tabs or change column ordering.

## Shutdown

Remove the two installable triggers and disable the demo web-app deployment when finished. Restrict or delete the test Form and spreadsheet according to your test-data retention policy. Do not set LIVE until the organisation has completed its own security and integration acceptance tests.
