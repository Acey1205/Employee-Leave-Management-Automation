# Administration, security and limitations

## HR administration

Edit Employees A:G to register a unique email, name, join date, annual entitlement, direct supervisor, HR manager and optional manager. Reassignment only requires changing the supervisor address; no script edit is needed. Use one record per employee, lower-case addresses and real date cells. Changing an employee's entitlement, join date or holiday calendar recalculates past ledger balances; review the implications before editing. The directory and holiday list are intentionally simple and manageable by nontechnical users.

Add confirmed gazetted holiday dates in Holidays, using one real date per row. Weekend exclusions are automatic. Islamic holiday dates are not predicted by the system. Keep the Settings sheet and response ledger restricted to authorised administrators. Do not delete, sort partially or modify formula/decision/token columns independently of their complete rows.

## Why the system is lightweight

The original implementation reflected an organisation's preference for low overhead, editable reporting relationships and minimal administrative training. The author reports that it remained in use after the internship, with occasional maintenance requests mainly related to the hardcoded holiday calendar. The portfolio edition removes that hardcoded calendar and standardises date logic. Its enhancements are independent of the company's working deployment.

## Known limitations (review before production)

- Email links contain UUID-based tokens and require POST confirmation; possession of a link is not proof of supervisor identity. Links do not expire, forwarded links may be used, and a prior supervisor's existing link is not invalidated automatically after reassignment. A proper identity/role system, token expiry and revocation are recommended for sensitive use. Hiding the token column is not a security boundary.
- The form's explicit email is not authenticated against the submitter; a restricted organisational form and verified identity integration are needed to prevent impersonation.
- The script has no dedicated audit log, overlap detection, cancellation workflow, leave-type-specific pools, accrual/carryover or multi-stage approvals. Repeated overlapping approved requests can consume quota more than once. HR approval is reserved, not a required decision.
- The calendar and entitlement data are live inputs, not frozen historical records. Changing past holidays, employee joining dates or quotas can affect prior balances. Use append-only policies or snapshotting for auditable accounting.
- Google Forms, Sheets, Apps Script, mail quotas and trigger availability constrain throughput. Script locks reduce simultaneous decisions, but mail is not transactional: an error after a ledger update may leave a notification unsent. Check Apps Script executions and manually reconcile. The exact reminder date may be missed if a trigger fails.
- This edition uses a simple Monday–Friday schedule and fixed half-day clock labels; other shift patterns need customisation. The rejection flow does not automatically notify HR of every decision.
- No live Workspace integration testing or security certification has been performed for the portfolio edition. The original company's reported operational experience is not evidence that the new edition has been deployed.

Custom implementations, authenticated approval portals, multi-stage workflows, ERP integrations, advanced audit logging and commercial managed services can be agreed with the author. The included evaluation license is not a commercial deployment license.
