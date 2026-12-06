CREATE TABLE public.luma_feed_owner (
  id boolean PRIMARY KEY DEFAULT true,
  user_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.luma_feed_owner TO authenticated;
GRANT ALL ON public.luma_feed_owner TO service_role;
ALTER TABLE public.luma_feed_owner ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their Luma feed ownership"
ON public.luma_feed_owner FOR SELECT TO authenticated
USING (auth.uid() = user_id);

ALTER TABLE public.luma_registrations ADD COLUMN user_id uuid;
GRANT SELECT ON public.luma_registrations TO authenticated;
CREATE POLICY "Users can view their Luma registrations"
ON public.luma_registrations FOR SELECT TO authenticated
USING (auth.uid() = user_id);