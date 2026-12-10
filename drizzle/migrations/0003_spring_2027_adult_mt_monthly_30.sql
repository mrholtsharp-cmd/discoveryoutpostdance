UPDATE public.class_schedule
SET monthly_tuition_cents = 3000
WHERE term_key = 'spring-2027'
  AND class_name IN ('Musical Theater Dance','Adult Ladies Tap','Adult Ladies Jazz')
  AND monthly_tuition_cents IS DISTINCT FROM 3000;