ALTER TABLE public.events
  ADD COLUMN tickets_sold integer,
  ADD COLUMN tickets_remaining integer,
  ADD CONSTRAINT events_tickets_sold_nonnegative CHECK (tickets_sold IS NULL OR tickets_sold >= 0),
  ADD CONSTRAINT events_tickets_remaining_nonnegative CHECK (tickets_remaining IS NULL OR tickets_remaining >= 0);