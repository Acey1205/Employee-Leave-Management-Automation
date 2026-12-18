# Employee Leave Management Automation

**Google Forms · Google Sheets · Google Apps Script**

A lightweight leave-management system originally designed, developed and deployed by Syed Asad Ali Shah during an Oracle NetSuite technical internship at Keystone Consulting. The author continues to provide occasional maintenance when requested. This independent portfolio adaptation contains fictional data and no live company deployment configuration.

## What it does

- Collects leave requests through Google Forms and records them in Sheets.
- Calculates working days, excluding weekends and an editable holiday calendar; supports full days and both half-day shifts (09:00–13:00 and 13:00–17:00 Pakistan time).
- Calculates annual leave entitlement using each employee's employment anniversary, rather than a calendar-year reset.
- Routes approval requests to the supervisor listed in an HR-maintained employee directory, logs submissions to HR and optionally management, and communicates decisions to the employee.
- Sends one scheduled reminder two calendar days before leave for pending requests submitted at least three days in advance.
- Rechecks available quota on approval; uses unique approval links with a confirmation step.

## Workflow

```mermaid
flowchart TD
 A[Employee submits Google Form] --> B[Google Sheets response row]
 B --> C[Apps Script form-submit trigger]
 C --> D{Valid dates and sufficient quota?}
 D -- No --> E[Reject and email employee]
 D -- Yes --> F[Email supervisor and log to HR]
 F --> G{Supervisor confirmation}
 H[Daily reminder trigger] --> F
 G -- Reject --> E
 G -- Approve --> I[Recheck quota]
 I -- Insufficient --> E
 I -- Sufficient --> J[Record approval and email employee, supervisor and HR]
```

## Try the demo

Download the [example workbook](demo/Employee_Leave_Demo.xlsx) and see [setup instructions](docs/Setup-Guide.md), [business rules and examples](docs/Business-Rules.md), [administration and limitations](docs/Administration-and-Limitations.md) and [test results](tests/Test-Results.md). The workbook has fictional employee records and formula-driven example responses. A fresh Google Form creates a separate live response tab; the script adds the calculated columns on submission.

![Redacted original supervisor approval email](screenshots/approval-email-redacted.webp)

*Original trial-phase email layout, with identifying information permanently replaced. The portfolio edition adds a confirmation page before a decision is recorded.*

## Design rationale and scope

The original organisation requested a lightweight workflow that HR could administer without programming skills. A spreadsheet-based reporting hierarchy and email approval links were chosen for simplicity. The portfolio edition improves date handling, configurable holidays, quota validation and link confirmation without requiring a separate database or HR portal. Link possession is not identity verification; consult the documented limitations before any production use. The original deployment is not modified by this repository.

## Verification

26 offline tests passed under Node.js 22 using simulated Google services. Workbook examples were evaluated and checked for formula errors. Live Google Workspace deployment, Forms linkage, real email delivery, permissions and scheduling have not been exercised in an authorised test environment. This is a demonstrable portfolio adaptation, not a certified production release.

## Author and commercial enquiries

Syed Asad Ali Shah — Computer Science (Data Science), Monash University Malaysia. Available for employment, custom workflow development, organisation-specific adaptations, integrations and commercial licensing or managed software services by agreement. See [license](LICENSE).
