# Dependency compatibility

- Keep the Seroval override compatible with the installed seroval-plugins peer requirement and its `seroval/shared` imports; older overrides can break both the preview and the production bundle.
- Cash discount amounts live only in `src/lib/cash-discount.ts` (monthly vs semester plan); registration summary and invoice creation must both use it so shown totals match invoices.
- Unit tests run with `bun run test` (vitest), colocated as `*.test.ts`.
- Staged schedule changes render only on preview hosts via `src/lib/preview-host.ts`; preview and published share one database, so live class rows change only after owner approval.
- Billing terms live in `src/lib/terms.ts`; `TERM_CUTOVER_RELEASED` is on since the Jan 2027 cutover migration (drizzle 0001) added class `active`/`registration_open`/`term_key`; new terms are added to `TERMS`, and classes created in the admin get the open term key so renewals include them.
- Studio registration emails and the admin roster export share `src/lib/registration-roster.ts` (columns, amounts, CSV escaping); the recipient is fixed in the template and delivery is tracked per registration in `registration_notifications` so failures are resendable without re-registering.
- Stripe keys are chosen only in `src/lib/stripe-key.ts` via async `getStripe()` (request helper loaded inside a server-only fn so client bundles stay clean): preview (dev server or preview host) requires a `sk_test_`/`rk_test_` STRIPE_TEST_SECRET_KEY and fails closed, production uses STRIPE_SECRET_KEY only — so previews can never charge live.
