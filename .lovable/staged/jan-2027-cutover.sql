-- Jan 6–Apr 28, 2027 cutover. NOT APPLIED. Run once, in one transaction, in the
-- same release that sets TERM_CUTOVER_RELEASED = true in src/lib/terms.ts.
-- Replace both __MONTHLY_*__ tokens with the owner-confirmed monthly online
-- prices in cents first; the file is invalid SQL until then, on purpose.
-- Deletes nothing. Enrollments, invoices, line items and attendance are untouched.

-- 1. Schema (additive; defaults keep today's rows behaving as now)
ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS registration_open boolean NOT NULL DEFAULT true;
ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS term_key text;
COMMENT ON COLUMN public.class_schedule.active IS 'false = retired class: kept for history, hidden from schedule and registration';
COMMENT ON COLUMN public.class_schedule.registration_open IS 'false = shown on schedule only (e.g. Ross)';

-- 2. Retire every current class (Fall 2026 term). Their active enrollments stay
--    as records; renewals ignore them because they have no Jan–Apr term_key.
UPDATE public.class_schedule SET active = false, registration_open = false, term_key = 'fall-2026'
WHERE term_key IS NULL;

-- 3. New Wednesday classes (overlaps intentional: several teachers/rooms)
INSERT INTO public.class_schedule
  (day, class_name, time, sort_order, age_group, monthly_tuition_cents, semester_tuition_cents, active, registration_open, term_key)
VALUES
  ('Wednesday','Ross','12:30–1:00',1,NULL,NULL,NULL,true,false,'spring-2027'),
  ('Wednesday','Littles Movement','1:00–1:30',2,NULL,__MONTHLY_30__,11000,true,true,'spring-2027'),
  ('Wednesday','Dance','1:00–2:00',3,'5–6',__MONTHLY_60__,13000,true,true,'spring-2027'),
  ('Wednesday','Dance','1:30–2:30',4,'7–9',__MONTHLY_60__,13000,true,true,'spring-2027'),
  ('Wednesday','Dance','2:00–3:00',5,'9–12',__MONTHLY_60__,13000,true,true,'spring-2027'),
  ('Wednesday','Musical Theater Dance','3:00–3:30',6,NULL,__MONTHLY_30__,11000,true,true,'spring-2027'),
  ('Wednesday','Adult Ladies Tap','3:30–4:00',7,NULL,__MONTHLY_30__,11000,true,true,'spring-2027'),
  ('Wednesday','Adult Ladies Jazz','4:00–4:30',8,NULL,__MONTHLY_30__,11000,true,true,'spring-2027'),
  ('Wednesday','After School Dance','4:30–5:30',9,NULL,__MONTHLY_60__,13000,true,true,'spring-2027');

-- Expected: 9 rows with term_key 'spring-2027' (8 registration_open), every older row active=false.
