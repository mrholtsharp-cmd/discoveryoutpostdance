-- Jan 6–Apr 28, 2027 cutover. NOT APPLIED. Run once, in one transaction, in the
-- same release that sets TERM_CUTOVER_RELEASED = true in src/lib/terms.ts.
-- Prices (owner-confirmed Dec 7 2026): monthly $35 online for every class;
-- semester $110 (30 min) / $130 (1 hour) online. Cash discounts are applied in code.
-- Deletes nothing. Enrollments, invoices, line items and attendance are untouched.

-- 1. Schema (additive; defaults keep today's rows behaving as now)
ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS registration_open boolean NOT NULL DEFAULT true;
ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS term_key text;
COMMENT ON COLUMN public.class_schedule.active IS 'false = retired class: kept for history, hidden from schedule and registration';
COMMENT ON COLUMN public.class_schedule.registration_open IS 'false = shown on schedule only (e.g. Ross)';

-- 2. Retire every current class (Fall 2026 term). Their enrollments were already
--    cancelled on Dec 7, 2026 and are not touched here. Runs only on the first
--    apply (before any spring-2027 class exists); after release the admin gives
--    every new class a term_key, so a re-run can never retire a current class.
UPDATE public.class_schedule SET active = false, registration_open = false, term_key = 'fall-2026'
WHERE term_key IS NULL
  AND NOT EXISTS (SELECT 1 FROM public.class_schedule WHERE term_key = 'spring-2027');

-- 3. New Wednesday classes (skipped if already inserted, so a re-run cannot duplicate them) (overlaps intentional: several teachers/rooms)
INSERT INTO public.class_schedule
  (day, class_name, time, sort_order, age_group, monthly_tuition_cents, semester_tuition_cents, active, registration_open, term_key)
SELECT * FROM (VALUES
  ('Wednesday','Ross','12:30 PM – 1:00 PM',1,NULL,NULL,NULL,true,false,'spring-2027'),
  ('Wednesday','Littles Movement','1:00 PM – 1:30 PM',2,NULL,3500,11000,true,true,'spring-2027'),
  ('Wednesday','Dance','1:00 PM – 2:00 PM',3,'5–6',3500,13000,true,true,'spring-2027'),
  ('Wednesday','Dance','1:30 PM – 2:30 PM',4,'7–9',3500,13000,true,true,'spring-2027'),
  ('Wednesday','Dance','2:00 PM – 3:00 PM',5,'9–12',3500,13000,true,true,'spring-2027'),
  ('Wednesday','Musical Theater Dance','3:00 PM – 3:30 PM',6,NULL,3000,11000,true,true,'spring-2027'),
  ('Wednesday','Adult Ladies Tap','3:30 PM – 4:00 PM',7,NULL,3000,11000,true,true,'spring-2027'),
  ('Wednesday','Adult Ladies Jazz','4:00 PM – 4:30 PM',8,NULL,3000,11000,true,true,'spring-2027'),
  ('Wednesday','After School Dance','4:30 PM – 5:30 PM',9,NULL,3500,13000,true,true,'spring-2027')
) AS v(day, class_name, time, sort_order, age_group, monthly_tuition_cents, semester_tuition_cents, active, registration_open, term_key)
WHERE NOT EXISTS (SELECT 1 FROM public.class_schedule WHERE term_key = 'spring-2027');

-- Expected: 9 rows with term_key 'spring-2027' (8 registration_open), every older row active=false.
