# Jan 6–Apr 28, 2027 schedule — activation notes (NOT applied)

Staged list: `src/lib/next-season-draft.ts` (shown on preview hosts only).

Why it isn't live yet: preview and published share one database, and registration
lists every row in `class_schedule`. Going live needs, after owner approval:

1. Migration: add `class_schedule.active boolean not null default true` and
   `class_schedule.registration_open boolean not null default true`.
2. Code: public Schedule shows `active` rows; registration, Tuition page and
   invoice creation also require `registration_open`. Admin class editor gets both switches.
3. Data: set `active = false` on the current Tuesday/Thursday rows (no deletes —
   enrollments, invoices and attendance reference them), insert the 9 Wednesday rows
   with monthly/semester online prices; Ross gets `registration_open = false`, no price.
4. Remove the preview-only staged cards.

Cash discount ($5 monthly / $10 semester per class) is global code, not tied to this list.
