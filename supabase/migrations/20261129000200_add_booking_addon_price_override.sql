alter table public.booking_addon
  add column if not exists price_at_booking numeric;
