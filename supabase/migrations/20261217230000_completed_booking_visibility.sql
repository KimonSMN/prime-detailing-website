-- Keep historical bookings intact while removing them from the default workspace views.
create table if not exists public.testing_hidden_bookings (
  booking_id uuid primary key references public.booking(id) on delete cascade,
  hidden_at timestamptz not null default now()
);
alter table public.testing_hidden_bookings enable row level security;
revoke all on public.testing_hidden_bookings from public,anon,authenticated;
grant all on public.testing_hidden_bookings to service_role;

create or replace function public.testing_booking_visibility(p_action text, p_id uuid default null) returns integer
language plpgsql set search_path=public,pg_temp as $$
declare affected integer;
begin
  perform pg_advisory_xact_lock(731849205);
  if p_action='hide_existing' then
    insert into public.testing_hidden_bookings(booking_id)
      select id from public.booking where status::text='completed'
        and (preferred_at at time zone 'Europe/Athens')::date < (now() at time zone 'Europe/Athens')::date
      on conflict do nothing;
  elsif p_action='restore' and p_id is not null then
    delete from public.testing_hidden_bookings where booking_id=p_id;
  elsif p_action='restore_all' then
    delete from public.testing_hidden_bookings;
  else raise exception 'Invalid visibility action'; end if;
  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- Log a historical visit and its client/vehicle in one transaction.
create or replace function public.testing_log_completed_booking(p_client jsonb, p_booking jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare hits text[]; cid text; cid_vehicle_id text; e text := nullif(lower(trim(p_client->>'email')),'');
  ph text := nullif(public.testing_phone_key(p_client->>'phone'),''); v jsonb;
begin
  perform pg_advisory_xact_lock(731849205);
  if exists(select 1 from public.booking where id::text=p_booking->>'id') then return; end if;
  if coalesce(trim(p_client->>'name'),'')='' or coalesce(trim(p_client->>'vehicle'),'')='' or p_booking->>'status'<>'Completed' then
    raise exception 'Invalid completed booking'; end if;
  select coalesce(array_agg(distinct id),'{}') into hits from (
    select id::text as id from public.customer where (e is not null and lower(trim(email))=e)
      or (ph is not null and public.testing_phone_key(phone)=ph)
    union all select client_id from public.testing_client_contacts where (kind='email' and value=e) or (kind='phone' and value=ph)
  ) matches where exists(select 1 from public.customer c where c.id::text=matches.id)
    and not exists(select 1 from public.testing_workspace_meta m where m.kind='client' and m.entity_id=matches.id and m.payload->>'deleted'='true');
  if cardinality(hits)>1 then raise exception 'Conflicting client contacts'; end if;
  cid := public.testing_workspace_resolve_client(p_client || jsonb_build_object('email',e,'phone',ph),p_client->>'id');
  update public.customer set email=coalesce(nullif(email,''),e),phone=coalesce(nullif(phone,''),ph) where id::text=cid;
  v := jsonb_build_object('id',p_client->>'vehicleId','name',p_client->>'vehicle','color','','plate','','notes','');
  perform public.testing_client_add_vehicles(cid,jsonb_build_array(v));
  select x->>'id' into cid_vehicle_id from jsonb_array_elements(public.testing_client_vehicles(cid)) x
    where lower(trim(x->>'name'))=lower(trim(p_client->>'vehicle')) limit 1;
  perform public.testing_workspace_apply(jsonb_build_array(jsonb_build_object('kind','booking','op','create',
    'id',p_booking->>'id','value',p_booking || jsonb_build_object('clientId',cid,'vehicleId',coalesce(cid_vehicle_id,v->>'id')))));
end;
$$;
revoke all on function public.testing_booking_visibility(text,uuid),public.testing_log_completed_booking(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.testing_booking_visibility(text,uuid),public.testing_log_completed_booking(jsonb,jsonb) to service_role;
