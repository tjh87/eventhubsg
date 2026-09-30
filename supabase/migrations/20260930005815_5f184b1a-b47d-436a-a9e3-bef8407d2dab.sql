CREATE TABLE public.luma_registrations (
  source_url text PRIMARY KEY,
  status text NOT NULL DEFAULT 'registered',
  synced_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.luma_registrations TO service_role;
ALTER TABLE public.luma_registrations ENABLE ROW LEVEL SECURITY;