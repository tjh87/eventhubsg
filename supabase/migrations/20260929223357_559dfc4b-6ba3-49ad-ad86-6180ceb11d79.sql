CREATE TABLE public.event_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status = 'confirmed'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, event_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_attendance TO authenticated;
GRANT ALL ON public.event_attendance TO service_role;
ALTER TABLE public.event_attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their attendance" ON public.event_attendance FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can confirm attendance" ON public.event_attendance FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their attendance" ON public.event_attendance FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can remove their attendance" ON public.event_attendance FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX event_attendance_user_id_idx ON public.event_attendance(user_id);
CREATE INDEX event_attendance_event_id_idx ON public.event_attendance(event_id);

CREATE TABLE public.calendar_feed_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_feed_tokens TO authenticated;
GRANT ALL ON public.calendar_feed_tokens TO service_role;
ALTER TABLE public.calendar_feed_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their calendar token" ON public.calendar_feed_tokens FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can create their calendar token" ON public.calendar_feed_tokens FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can rotate their calendar token" ON public.calendar_feed_tokens FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can remove their calendar token" ON public.calendar_feed_tokens FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.set_attendance_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_event_attendance_updated_at
BEFORE UPDATE ON public.event_attendance
FOR EACH ROW EXECUTE FUNCTION public.set_attendance_updated_at();

CREATE TRIGGER set_calendar_feed_tokens_updated_at
BEFORE UPDATE ON public.calendar_feed_tokens
FOR EACH ROW EXECUTE FUNCTION public.set_attendance_updated_at();