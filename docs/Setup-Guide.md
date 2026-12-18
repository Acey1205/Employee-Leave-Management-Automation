# Version 1.0 — setup and demonstration

This branch contains the original developer copy, not an export of the deployed HR account. The deployment URL is replaced with a placeholder. The workbook template is generated using the included `src/CreateDemoWorkbook.gs` helper; it contains fictional data only. No live integration testing has been performed on this archived copy.

## 1. Create the workbook
Create a blank Google spreadsheet, open Extensions > Apps Script, paste the contents of CreateDemoWorkbook.gs into a temporary script file, and run createV1DemoWorkbook. This creates Employees, Examples and a header-only Form Responses 4 tab. The Examples tab is an illustrative ledger; it is not used by the production script. It uses the original TODAY-based entitlement formulas. Dates in the examples follow the current year; approved days in column I represent values written by the original script. To export an Excel copy, choose File > Download > Microsoft Excel (.xlsx).

## 2. Connect a form
Create a Google Form with questions in this order: Leave Type (choice), From Date (date), To Date (date), Reasoning/Comments (paragraph), Email Address (email text), Leave Category (choice: Full Day, Half Day: First Half, Half Day: Second Half). Disable automatic email collection. Link the form to the spreadsheet; Google creates a new response tab. Delete the empty template Form Responses 4 and rename the actual linked response tab Form Responses 4. Copy H1:Q1 from Examples to the live response tab. Copy H2:M2 formulas from Examples to the corresponding response row before testing; extend formulas to new rows as needed, without inserting blank prefilled rows that interfere with Forms. Column I is overwritten by the submission script. Formula propagation for future submissions must be configured and tested in Sheets.

## 3. Configure script and triggers
Paste src/Code.gs into the bound Apps Script project. Deploy a web app with an access policy appropriate for an isolated test account, running as the owner. Replace the placeholder WEB_APP_URL with the resulting /exec URL and update the deployment. Set the spreadsheet/project timezones consistently with the archived developer copy's date handling; the original uses Asia/Singapore formatting and Pakistan offsets and may have edge cases. Use controlled test mailboxes instead of fictional .invalid addresses before running triggers. Never use real employee information for evaluation.

Install the spreadsheet On form submit trigger for onFormSubmit and a daily time-driven trigger for processSupervisorReminders. The original trial screenshot used a 9–10 AM window in GMT+08:00. Verify the desired business timezone and schedule. The original reminder condition is not exactly a two-day-before schedule.

## 4. Examples and limitations
The example ledger illustrates full-day approval, half-day approval, supervisor rejection, quota rejection, and pending approval. Only approved rows contribute to the balance. Weekends are excluded by NETWORKDAYS for multi-day spreadsheet estimates; the original script overwrites I using its hardcoded holiday list. Half-day and single-day holiday edge cases remain as originally implemented. The original developer copy is retained for historical reference, not recommended for a new operational deployment. Row-based approval URLs do not independently authenticate supervisors; links may be forwarded or manipulated. Dates, holidays and quota policies need review before use. See the enhanced branch for the independent development version.

