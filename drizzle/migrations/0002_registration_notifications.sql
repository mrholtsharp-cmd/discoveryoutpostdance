CREATE TABLE public.registration_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE,
  parent_id uuid,
  invoice_id uuid,
  registration_ids uuid[] NOT NULL DEFAULT '{}',
  recipient text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  last_message_id uuid,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.registration_notifications TO authenticated;
GRANT ALL ON public.registration_notifications TO service_role;
ALTER TABLE public.registration_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view registration notifications" ON public.registration_notifications
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));