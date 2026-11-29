-- Athens midnight at the start and end of the temporary staffing period.
create or replace view public.scheduled_booking_availability as
select preferred_at, status::text as status, total_minutes::bigint as total_minutes
from public.booking_availability
where preferred_at < timestamptz '2026-12-07 00:00 Europe/Athens'
   or preferred_at >= timestamptz '2027-01-01 00:00 Europe/Athens'
union all
select b.preferred_at, b.status::text,
       coalesce(services.minutes, 0) + coalesce(addons.minutes, 0)
from public.booking b
left join lateral (
  select sum((ceil(s.duration_min::numeric / 120)::integer * 60) * bs.quantity) as minutes
  from public.booking_service bs
  join public.service s on s.id = bs.service_id
  where bs.booking_id = b.id
) services on true
left join lateral (
  select sum(
    case
      when a.slug in ('engineBay', 'headlightRestoration', 'windowCoating') then a.duration_min::integer
      when a.duration_min > 60 then ceil(a.duration_min::numeric / 120)::integer * 60
      else 0
    end * coalesce(ba.quantity, 1)
  ) as minutes
  from public.booking_addon ba
  join public.addon a on a.id = ba.addon_id
  where ba.booking_id = b.id
) addons on true
where b.preferred_at >= timestamptz '2026-12-07 00:00 Europe/Athens'
  and b.preferred_at < timestamptz '2027-01-01 00:00 Europe/Athens'
  and b.status in ('pending', 'confirmed');
