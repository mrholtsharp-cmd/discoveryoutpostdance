# Simplify schedule and price management

## What I found (from the code, no data or billing settings inspected)

There are currently **four** places prices live, and they do not talk to each other:

1. **Classes screen (Admin → Classes)** — each class stores day, time, age group, teacher, capacity and a monthly price. This is what registration and invoices actually charge. The semester price exists behind the scenes but can't be edited on this screen (it falls back to monthly × 4).
2. **Tuition screen (Admin → Tuition)** — a separate list of tuition items, each needing a Stripe price ID. Nothing customers pay with reads it; only this admin screen uses it.
3. **Public Tuition page** — prices are typed directly into the page ($35/mo, $30/mo, $140, $120 and the class names). Editing anything in the admin does not change it.
4. **Fixed fees** — registration fee ($10), recital fee ($10) and cash discount ($5/class) are fixed in code.

So yes, they conflict: changing a class price in Admin → Classes changes what families are invoiced, but the public Tuition page keeps showing the old price, and Admin → Tuition changes nothing customers see or pay.

Stripe checkout is already safe: the payment link is built from each invoice's own total at the time it is created, not from saved Stripe prices. That means the class price is the single thing that needs to be right.

## Proposed cleanup

1. **One place for class prices: Admin → Classes.** Add the semester price field, show both prices as dollars (not cents), and show a plain "Families will see: $35/month or $140/semester" preview before saving.
2. **Public Tuition page reads from Classes.** Group classes by price automatically, so editing a class updates the page.
3. **Fees editable in admin.** Move registration fee, recital fee and cash discount into a small "Studio fees" section on the Tuition screen, used by both the page and invoices.
4. **Retire the old tuition items list.** Hide the Stripe price ID screen (keep the old rows untouched, read-only, so nothing is lost).
5. **Safety rules on price edits:** changes apply to new invoices only; already sent or paid invoices never change. Show a warning listing how many families have open unpaid invoices on that class.
6. **Friendlier Classes screen:** day/time pickers instead of free text, "Hide from public schedule" switch instead of deleting, and a confirmation before deleting a class with enrolled students.

## Seasonal automatic updates

Today the season is fixed in code (charging Aug–Nov, monthly renewal job runs on its own). For dependable seasonal changes:

- Add a **Seasons** concept: e.g. "Fall 2027" with its own start/end months, class list and prices, saved as a draft.
- Owner prepares next season's schedule and prices ahead of time, previews the public pages, then picks a **go-live date**.
- A daily scheduled check switches the public schedule, tuition page and new invoices to the new season on that date, and emails you a confirmation. Existing enrollments and invoices from the old season stay as they were.
- Monthly renewal invoices use the price of the season they belong to.

This is the biggest piece; I recommend doing steps 1–4 first, then Seasons as a second phase.

## Screens and files that would change

- Admin → Classes: `src/routes/_authenticated/admin.classes.tsx`, `src/lib/admin-v2.functions.ts`
- Admin → Tuition (becomes "Studio fees"): `src/routes/_authenticated/admin.tuition.tsx`, `src/lib/tuition.functions.ts`
- Public Tuition page: `src/routes/tuition.tsx`
- Fee usage: `src/lib/business.ts`, `src/lib/invoices.functions.ts`, `src/lib/monthly-invoices.functions.ts`
- Phase 2 (Seasons): `src/lib/season.ts`, new Admin → Seasons screen, the monthly renewal job in `src/routes/api/public/hooks/monthly-tuition-invoices.ts`

## Technical details

- New small `studio_settings` table (fees, cash discount) with admin-only write and public read for display values; RLS + grants.
- Public tuition page uses a public server function returning only active classes' display fields and prices.
- `tuition_items` left in place, admin UI removed; drop later only with your approval.
- Phase 2: `seasons` table (name, start/end month, go_live_at, status draft/active/archived) and `season_id` on `class_schedule`; scheduled job flips status; invoices already snapshot amounts in line items, so history is preserved.
- No Stripe products/prices, secrets or live billing settings are touched; checkout keeps using invoice totals.

## What I need from you

- Should every class have its own price, or do you prefer price groups (e.g. "Standard $35", "Musical Theater $30") that classes pick from?
- Is the season always Aug–Nov, or do you also run spring/summer sessions?
- When a price changes mid-season, should unsent upcoming monthly invoices use the new price or keep the old one?
- Phase 1 only for now, or Phase 1 + Seasons together?
