# Employee Leave Management Automation

**Google Forms · Google Sheets · Google Apps Script**

A lightweight leave-management system originally designed, developed and deployed by Syed Asad Ali Shah during an Oracle NetSuite technical internship at Keystone Consulting. The author continues to provide occasional maintenance when requested. This independent portfolio adaptation contains fictional data and no live company deployment configuration.

## Versions

| Version | Status | Source |
|---|---|---|
| 1.0 | Original operational implementation (deployed in December 2025) | [Version 1.0 branch](https://github.com/Acey1205/Employee-Leave-Management-Automation/tree/v1.0) |
| 2.0 | In development — independent portfolio adaptation | [Current source](src/Code.gs) · [Setup guide](docs/Setup-Guide.md) |

Version 1.0 is archived on its own branch, based on the original developer copy. Its deployment URL has been replaced with a placeholder. Version 2.0 introduces selected improvements for future implementations; it has not been deployed to the original organisation.

## What's changed in version 2.0

| Feature | Version 1.0 | Version 2.0 |
|---|---|---|
| Employee directory and reporting hierarchy | Spreadsheet-managed | Preserved |
| Full and half-day leave | Supported | Preserved, with additional date validation |
| Holiday calendar | Hardcoded gazetted dates | Editable Holidays worksheet |
| Timezone | Mixed local offsets and formatting zones | Pakistan business timezone, consistent calendar-date arithmetic |
| Annual entitlement | Employee anniversary, calculated relative to today | Employee anniversary, calculated relative to requested leave date |
| Cross-anniversary requests | No explicit split validation | Separate requests required |
| Approval links | Row-based approve/reject links | Unique tokens and explicit confirmation |
| Quota check | At submission | At submission and approval |
| Reminder | Daily pending-request check | One reminder two days before leave, for eligible requests |
| Form and trigger setup | Manual | Setup helper functions |
| Email delivery | Normal delivery | OFF, TEST and LIVE modes |

The original design prioritised operational simplicity and nontechnical administration. Version 2.0 maintains that approach while providing a more configurable foundation for future custom implementations. It is currently in development; live Google Workspace integration has not been validated.

## What it does (version 2.0)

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

## Author and commercial enquiries

Syed Asad Ali Shah — Computer Science (Data Science), Monash University Malaysia. Available for employment, custom workflow development, organisation-specific adaptations, integrations and commercial licensing or managed software services by agreement. See [license](LICENSE).
