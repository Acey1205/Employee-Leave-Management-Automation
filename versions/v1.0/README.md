# Version 1.0 — Original implementation

Originally developed and deployed during the author's internship at Keystone Consulting in 2025–2026, and maintained occasionally thereafter. This is an archival copy of the original script, with the live web application URL replaced by a placeholder for privacy. It is not a copy of the live deployment or its current data.

[Original Apps Script](Code.gs)

## Architecture

Google Form → Google Sheets → installable form-submit trigger → quota validation and supervisor email → approval/rejection web app → employee receipt. A second daily time-driven trigger checks outstanding requests.

The original workbook used formula-driven columns and a configurable Employees directory for annual entitlement and routing. It excluded weekends and used a hardcoded holiday list in the script. The original spreadsheet is not included because it contains employee information; the [version 2.0 demonstration workbook](../../demo/Employee_Leave_Demo.xlsx) is fictional and has a revised column/formula contract, so it should not be treated as a drop-in version 1.0 replacement.

## Operational design

The original organisation prioritised simplicity, email-based approvals and an HR-maintainable hierarchy. Version 1.0 reflects that scope; its row-based approval links do not independently verify the supervisor's identity. It is provided for historical reference, not recommended for a new deployment as-is.

For a comparison and the independent in-development adaptation, see the [main README](../../README.md).
