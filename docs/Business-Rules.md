# Business rules and worked examples

## Calendar and quota

The system uses Pakistan business dates and treats Monday–Friday as working days, except dates on Holidays. Holidays must be real spreadsheet date values, with up to 999 entries. Dates shown in the sample workbook are fictional closures, not an official Pakistan gazetted calendar. Holiday updates are entered manually after official announcements. Half-day categories are exactly `Half Day: First Half` (09:00–13:00) and `Half Day: Second Half` (13:00–17:00); each deducts 0.5 on a working day and must begin and end on the same date. The leave-type categories Casual, Sick, Annual and Other share one entitlement pool in this edition; they are not independent balances.

Each entitlement period starts on the employee's most recent anniversary relative to the requested leave start, ends the day before the next anniversary, and is independent of today's date. Feb 29 joins follow spreadsheet DATE overflow: March 1 in non-leap years. Requests spanning the anniversary must be split into separate requests. Only approved requests count towards the balance, and approval repeats the quota check. A pending request does not reserve quota. Balances in the ledger are current within each period, not immutable historical snapshots.

## Examples (fictional)

| Scenario | Input | Expected result |
|---|---|---|
| Full day | Jan 5 2026 | 1 day |
| Morning half | Jan 13 2026 | 0.5 day, 09:00–13:00 |
| Afternoon half | Jan 14 2026 | 0.5 day, 13:00–17:00 |
| Non-working range | Jan 10–12 2026; Jan 12 is configured closure | 0 days; automatic rejection |
| Includes weekend | Jan 15–19 2026 | 3 working days |
| Insufficient quota | 3 working days against 2 remaining | Automatic rejection |
| Supervisor rejection | Valid one-day request | Rejected; no quota consumed |
| Reminder | Submitted Jan 14 for Jan 22; still pending on Jan 20 | One reminder |
| Anniversary crossing | Jan 9–13 for Jan 10 anniversary | Rejected; split into separate requests |
| Invalid half-day span | Jan 13–14, half-day category | Automatic rejection |

Alex Demo has a Jan 10 anniversary and 10 days per period. One approved day on Jan 5 belongs to the prior period (9 remaining). The two approved half-days and three-day range in the current period consume 4 days, leaving 6. Sam Demo has a two-day quota and the three-day request is rejected. The example table represents a completed illustrative ledger; the pending reminder flag is simulated and no email was sent from it.

## Communication

Valid submissions generate a supervisor email with approval/rejection buttons and an informational HR log (optionally copied to management). Opening a link displays confirmation; POST records the decision. On approval, the employee receives a receipt copied to the supervisor and HR. On rejection, the employee receives the reason and remaining balance where available. Short-notice submissions (less than three calendar days) receive no automated reminder. The daily reminder sends only on the two-day-before date; it does not retry missed days.
