# Jan 6–Apr 28, 2027 release (prepared, NOT applied)

Blocked on: owner confirming monthly online prices (30 min $30 or $35; 1 hour $35 or $40).
Semester online: $110 (30 min) / $130 (1 hour). Cash: −$5/class monthly, −$10/class semester.

## Release steps, in order, same sitting
1. Fill the two `__MONTHLY_*__` tokens in `jan-2027-cutover.sql`; apply it as one migration.
2. Set `TERM_CUTOVER_RELEASED = true` in `src/lib/terms.ts`; remove the preview-only staged cards.
3. Publish. Do it before Jan 1, 2027 08:00 UTC (renewal cron) and before any December registration.

## Effects once released
- Schedule: only active rows (9 Wednesday classes incl. Ross). Registration/Tuition: 8, no Ross.
- Registration invoices: semester_year 2027, label "Jan–Apr 2027"; monthly-plan "one invoice" = months left in term.
- Renewal cron: Jan 1 none (registration invoice covers Jan); Feb/Mar/Apr only for Jan–Apr classes; none May onward.
- Old Fall 2026 enrollments (52 active) and their invoices stay as records; never renewed again.
- After Apr 28, 2027 registration says the next term isn't open until a new term is added to `TERMS`.
- A later Fall 2027 term also uses semester_year 2027; give it a distinct key and check renewal grouping first.
