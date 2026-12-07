# Jan 6–Apr 28, 2027 release (prepared, NOT applied)

Prices confirmed: monthly $35 online / $30 cash for every class; semester $110/$100 (30 min), $130/$120 (1 hour).
Waiting on: owner review of the exact SQL before it is applied.

## Release steps, in order, same sitting
1. Apply `jan-2027-cutover.sql` as one migration.
2. Set `TERM_CUTOVER_RELEASED = true` in `src/lib/terms.ts`; remove the preview-only staged cards.
3. Publish. Do it before Jan 1, 2027 08:00 UTC (renewal cron) and before any December registration.

## Effects once released
- Schedule: only active rows (9 Wednesday classes incl. Ross). Registration/Tuition: 8, no Ross.
- Registration invoices: semester_year 2027, label "Jan–Apr 2027"; monthly-plan "one invoice" = months left in term.
- Renewal cron: Jan 1 none (registration invoice covers Jan); Feb/Mar/Apr only for Jan–Apr classes; none May onward.
- Old enrollments: all 63 rows already status=cancelled by the owner on Dec 7, 2026 (outside this script); invoices untouched (42 new, 2 sent, 32 paid, 26 cancelled). The script does not touch enrollments, so re-running is harmless for them.
- After Apr 28, 2027 registration says the next term isn't open until a new term is added to `TERMS`.
- A later Fall 2027 term also uses semester_year 2027; give it a distinct key and check renewal grouping first.
- Old classes end Jan 6, 2027: with the switch off, legacy monthly renewals also stop from Jan 1, 2027 (`LEGACY_RENEWALS_END_ISO`), so no old enrollment is billed for January or later.
