CREATE TABLE public.mice_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL,
 start_time timestamptz NOT NULL,
 end_time timestamptz,
 venue_name text NOT NULL,
 address text,
 description text,
 image_url text,
 source_url text NOT NULL UNIQUE,
 source_links jsonb NOT NULL DEFAULT '[]'::jsonb,
 ticket_price text,
 date_only boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mice_events TO anon, authenticated;
GRANT ALL ON public.mice_events TO service_role;
ALTER TABLE public.mice_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public MICE event reads" ON public.mice_events FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX mice_events_start_time_idx ON public.mice_events(start_time);
CREATE TABLE public.mice_ingestion_runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source_url text NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 status text NOT NULL DEFAULT 'running',
 found integer NOT NULL DEFAULT 0,
 kept integer NOT NULL DEFAULT 0,
 merged integer NOT NULL DEFAULT 0,
 error text
);
GRANT ALL ON public.mice_ingestion_runs TO service_role;
ALTER TABLE public.mice_ingestion_runs ENABLE ROW LEVEL SECURITY;