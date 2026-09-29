create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  normalized_title text not null,
  description text,
  summary text,
  why_go text[] not null default '{}',
  tags text[] not null default '{}',
  category text not null check (category in ('AI','Tech','Finance')),
  start_time timestamptz not null,
  end_time timestamptz,
  city text not null,
  venue_name text,
  address text,
  host_name text,
  host_followers integer,
  host_event_count integer,
  primary_source text not null check (primary_source in ('luma','eventbrite','meetup')),
  source_url text not null unique,
  additional_links jsonb not null default '{}'::jsonb,
  is_approval_required boolean not null default false,
  ticket_price text,
  rsvp_count integer not null default 0,
  confidence real,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_events_category on public.events(category);
create index idx_events_start on public.events(start_time);
create index idx_events_city on public.events(city);
grant select on public.events to anon, authenticated;
grant all on public.events to service_role;
alter table public.events enable row level security;
create policy "Public read events" on public.events for select to anon, authenticated using (true);

create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  city text,
  status text not null default 'running',
  found integer not null default 0,
  kept integer not null default 0,
  merged integer not null default 0,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index idx_runs_started on public.ingestion_runs(started_at desc);
grant select on public.ingestion_runs to anon, authenticated;
grant all on public.ingestion_runs to service_role;
alter table public.ingestion_runs enable row level security;
create policy "Public read runs" on public.ingestion_runs for select to anon, authenticated using (true);

insert into public.events (title, normalized_title, description, summary, why_go, tags, category, start_time, end_time, city, venue_name, address, host_name, host_followers, host_event_count, primary_source, source_url, additional_links, is_approval_required, ticket_price, rsvp_count, confidence) values
('Agents in Production: Evals, Guardrails & Cost','agents in production evals guardrails cost','Practitioners from three AI labs walk through how they ship LLM agents to real users.','Hands-on talks on shipping LLM agents: eval harnesses, guardrails and inference cost control.', array['Concrete eval harness patterns you can copy','Q&A with staff engineers shipping agents','Small room — high founder density'], array['llm','agents','evals'],'AI', now() + interval '2 days 18 hours', now() + interval '2 days 21 hours','San Francisco','GitHub HQ','88 Colin P Kelly Jr St','Applied AI Collective',12400,86,'luma','https://lu.ma/sample-agents-prod','{"eventbrite":"https://www.eventbrite.com/e/sample-agents-prod"}',true,'Free',312,0.97),
('Fintech Infra Night: Ledgers, Rails & Stablecoins','fintech infra night ledgers rails stablecoins','Payments engineers on ledger design and new settlement rails.','Deep dive on double-entry ledgers, real-time rails and stablecoin settlement.', array['Ledger design war stories','Meet payments infra hiring managers','Stablecoin settlement demo'], array['payments','ledgers','stablecoins'],'Finance', now() + interval '4 days 18 hours', now() + interval '4 days 21 hours','New York','Ramp Office','28 W 23rd St','NYC Fintech Builders',5300,41,'luma','https://lu.ma/sample-fintech-infra','{}',false,'Free',188,0.94),
('Rust for Backend Engineers — Workshop','rust for backend engineers workshop','Bring a laptop. Build an async web service in Rust.','Three-hour hands-on workshop building an async Rust service with Axum and Tokio.', array['Ship a working service by the end','Mentors from core Tokio contributors','Great for Go/Node engineers switching'], array['rust','backend','workshop'],'Tech', now() + interval '6 days 17 hours', now() + interval '6 days 20 hours','London','Code Node','10 South Pl','London Rust Meetup',8900,120,'meetup','https://www.meetup.com/sample-rust-workshop','{}',false,'£10',96,0.92),
('Seed & Series A: What VCs Want in 2026','seed series a what vcs want 2026','Partners from four funds on AI-era fundraising.','Panel of seed and Series A partners on how AI-native startups get funded now.', array['Direct access to four active partners','Pitch-feedback breakout after panel','Curated founder-only guest list'], array['vc','fundraising'],'Finance', now() + interval '8 days 18 hours', now() + interval '8 days 20 hours','San Francisco','South Park Commons','380 Brannan St','Founders Forum SF',21000,64,'eventbrite','https://www.eventbrite.com/e/sample-seed-series-a','{}',true,'$25',240,0.9),
('Open-Source Multimodal Models Meetup','open source multimodal models meetup','Lightning talks on open vision-language models.','Lightning talks and demos on open vision-language and speech models.', array['Live demos of new open checkpoints','Researchers from Hugging Face & Nous','Free GPU credits raffle'], array['multimodal','open-source'],'AI', now() + interval '10 days 18 hours', now() + interval '10 days 21 hours','New York','Betaworks','29 Little W 12th St','NYC AI Tinkerers',15600,72,'meetup','https://www.meetup.com/sample-multimodal','{"luma":"https://lu.ma/sample-multimodal"}',false,'Free',410,0.96),
('Platform Engineering Summit: Kubernetes at Scale','platform engineering summit kubernetes at scale','Half-day summit on internal developer platforms.','Half-day summit on internal developer platforms and running Kubernetes at scale.', array['Case studies from 10k-node clusters','IDP vendor-neutral comparisons','Evening networking with SREs'], array['devops','kubernetes','platform'],'Tech', now() + interval '12 days 16 hours', now() + interval '12 days 21 hours','San Francisco','Moscone West','800 Howard St','CloudNative SF',9800,55,'eventbrite','https://www.eventbrite.com/e/sample-platform-eng','{}',false,'$49',520,0.91);