-- 1) Close public read on ingestion telemetry (exposes internal error text)
DROP POLICY IF EXISTS "Public read runs" ON public.ingestion_runs;
REVOKE SELECT ON public.ingestion_runs FROM anon, authenticated;
GRANT ALL ON public.ingestion_runs TO service_role;

-- 2) Private scheduler token (no API grants, never exposed)
CREATE TABLE IF NOT EXISTS public.scheduler_config (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32), 'hex')
);
REVOKE ALL ON public.scheduler_config FROM anon, authenticated;
GRANT ALL ON public.scheduler_config TO service_role;
ALTER TABLE public.scheduler_config ENABLE ROW LEVEL SECURITY;
INSERT INTO public.scheduler_config (id) VALUES (1) ON CONFLICT DO NOTHING;

-- 3) Refresh listings every 6 hours
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
SELECT cron.unschedule('ingest-singapore') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ingest-singapore');
SELECT cron.schedule('ingest-singapore', '0 */6 * * *', $$
  SELECT net.http_post(
    url := 'https://event-harmony-hub-53.lovable.app/api/public/hooks/ingest',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (SELECT token FROM public.scheduler_config WHERE id = 1)),
    body := '{"platforms":["luma","eventbrite","meetup"]}'::jsonb,
    timeout_milliseconds := 300000
  );
$$);