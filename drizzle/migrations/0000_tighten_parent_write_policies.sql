DROP POLICY IF EXISTS waitlist_owner_all ON public.waitlist_entries;
CREATE POLICY waitlist_owner_select ON public.waitlist_entries FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.students s JOIN public.parents p ON p.id = s.parent_id
  WHERE s.id = waitlist_entries.student_id AND p.auth_user_id = auth.uid()));

DROP POLICY IF EXISTS enrollments_owner_all ON public.enrollments;
CREATE POLICY enrollments_owner_select ON public.enrollments FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.students s JOIN public.parents p ON p.id = s.parent_id
  WHERE s.id = enrollments.student_id AND p.auth_user_id = auth.uid()));

DROP POLICY IF EXISTS "Parents create own invoice requests" ON public.invoice_requests;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND (
      auth.uid() IS NULL
      OR _user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
    )
$function$;