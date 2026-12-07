# Dependency compatibility

- Keep the Seroval override compatible with the installed seroval-plugins peer requirement and its `seroval/shared` imports; older overrides can break both the preview and the production bundle.
- Cash discount amounts live only in `src/lib/cash-discount.ts` (monthly vs semester plan); registration summary and invoice creation must both use it so shown totals match invoices.
- Unit tests run with `bun run test` (vitest), colocated as `*.test.ts`.
