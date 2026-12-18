-- Archive profiles without removing their bookings or contact details.
create table if not exists public.testing_archived_clients (
  client_id uuid primary key references public.customer(id) on delete cascade,
  archived_at timestamptz not null default now()
);
alter table public.testing_archived_clients enable row level security;
revoke all on public.testing_archived_clients from public,anon,authenticated;
grant all on public.testing_archived_clients to service_role;

create or replace function public.testing_client_archive(p_action text, p_id uuid default null) returns integer
language plpgsql set search_path=public,pg_temp as $$
declare affected integer;
begin
  perform pg_advisory_xact_lock(731849205);
  if p_action='archive_existing' then
    insert into public.testing_archived_clients(client_id)
      select c.id from public.customer c
      where not exists(select 1 from public.booking b where b.customer_id=c.id and b.status::text='confirmed')
        and not exists(select 1 from public.testing_workspace_meta m where m.kind='client' and m.entity_id=c.id::text and m.payload->>'deleted'='true')
      on conflict do nothing;
  elsif p_action='restore' and p_id is not null then
    delete from public.testing_archived_clients where client_id=p_id;
  elsif p_action='restore_all' then
    delete from public.testing_archived_clients;
  else raise exception 'Invalid client archive action'; end if;
  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- A new appointment brings an archived client back into the active list.
create or replace function public.testing_reactivate_booked_client() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  perform pg_advisory_xact_lock(731849205);
  if new.status::text in ('pending','confirmed') and new.customer_id is not null then
    delete from public.testing_archived_clients where client_id=new.customer_id;
  end if;
  return new;
end;
$$;
drop trigger if exists testing_reactivate_booked_client on public.booking;
create trigger testing_reactivate_booked_client after insert or update of status,customer_id on public.booking
for each row execute function public.testing_reactivate_booked_client();

create or replace function public.testing_delete_completed_booking(p_id uuid) returns void
language plpgsql set search_path=public,pg_temp as $$
declare current_status text;
begin
  select status::text into current_status from public.booking where id=p_id for update;
  if current_status is distinct from 'completed' then raise exception 'Booking is no longer completed'; end if;
  delete from public.booking_service where booking_id=p_id;
  delete from public.booking_addon where booking_id=p_id;
  delete from public.testing_workspace_meta where kind='booking' and entity_id=p_id::text;
  delete from public.booking where id=p_id;
end;
$$;
revoke all on function public.testing_client_archive(text,uuid),public.testing_reactivate_booked_client(),public.testing_delete_completed_booking(uuid) from public,anon,authenticated;
grant execute on function public.testing_client_archive(text,uuid),public.testing_delete_completed_booking(uuid) to service_role;

-- Keep manually re-entered 2026 clients separate from the legacy contact namespace.
-- The customer row retains the booking foreign key. Its contact fields stay null
-- until the legacy records have been reviewed and the new group is promoted.
create or replace function public.testing_keep_reentry_contacts_in_metadata() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=new.id::text and payload->>'reentry'='true') then
    new.email := null; new.phone := null;
  end if;
  return new;
end;
$$;
drop trigger if exists testing_keep_reentry_contacts_in_metadata on public.customer;
create trigger testing_keep_reentry_contacts_in_metadata before update of email,phone on public.customer
for each row execute function public.testing_keep_reentry_contacts_in_metadata();

create or replace function public.testing_workspace_register_contacts(p_id text, p jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare val text;
begin
  if coalesce(p->>'reentry','false')='true' or exists(select 1 from public.testing_workspace_meta
      where kind='client' and entity_id=p_id and payload->>'reentry'='true') then return; end if;
  for val in select lower(trim(x)) from (
    select p->>'email' x union all select jsonb_array_elements_text(coalesce(p->'emails','[]'::jsonb))
  ) q loop
    if coalesce(val,'') <> '' then
      insert into public.testing_client_contacts(kind,value,client_id) values('email',val,p_id) on conflict do nothing;
    end if;
  end loop;
  for val in select public.testing_phone_key(x) from (
    select p->>'phone' x union all select jsonb_array_elements_text(coalesce(p->'phones','[]'::jsonb))
  ) q loop
    if coalesce(val,'') <> '' then
      insert into public.testing_client_contacts(kind,value,client_id) values('phone',val,p_id) on conflict do nothing;
    end if;
  end loop;
end;
$$;

create or replace function public.testing_log_reentry_booking(p_client jsonb, p_booking jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare cid text; hits text[]; e text := nullif(lower(trim(p_client->>'email')),'');
  ph text := nullif(public.testing_phone_key(p_client->>'phone'),''); m jsonb; vehicle jsonb; vid text;
begin
  perform pg_advisory_xact_lock(731849205);
  if exists(select 1 from public.booking where id::text=p_booking->>'id') then return; end if;
  if coalesce(trim(p_client->>'name'),'')='' or coalesce(trim(p_client->>'vehicle'),'')=''
    or p_booking->>'status'<>'Completed' or left(p_booking->>'date',4)<>'2026' then
    raise exception 'Invalid re-entry booking'; end if;
  select coalesce(array_agg(entity_id),'{}') into hits from public.testing_workspace_meta
  where kind='client' and payload->>'reentry'='true' and (
    (e is not null and (lower(trim(payload->>'email'))=e or coalesce(payload->'emails','[]'::jsonb) ? e)) or
    (ph is not null and (public.testing_phone_key(payload->>'phone')=ph or coalesce(payload->'phones','[]'::jsonb) ? ph))
  );
  if cardinality(hits)>1 then raise exception 'Conflicting client contacts'; end if;
  cid := coalesce(hits[1],p_client->>'id');
  vehicle := jsonb_build_object('id',p_client->>'vehicleId','name',p_client->>'vehicle','color','','plate','','notes','');
  if cardinality(hits)=0 then
    insert into public.customer(id,full_name,email,phone) values(cid::uuid,p_client->>'name',null,null);
    m := jsonb_build_object('reentry',true,'name',p_client->>'name','email',coalesce(e,''),'phone',coalesce(ph,''),
      'emails',case when e is null then '[]'::jsonb else jsonb_build_array(e) end,
      'phones',case when ph is null then '[]'::jsonb else jsonb_build_array(ph) end,
      'vehicle',p_client->>'vehicle','vehicles',jsonb_build_array(vehicle));
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,m);
  else
    select payload into m from public.testing_workspace_meta where kind='client' and entity_id=cid;
    m := m || jsonb_build_object('email',coalesce(nullif(m->>'email',''),e,''),'phone',coalesce(nullif(m->>'phone',''),ph,''),
      'emails',coalesce((select jsonb_agg(distinct v) from jsonb_array_elements_text(coalesce(m->'emails','[]'::jsonb)||jsonb_build_array(e)) v where v is not null and v<>''),'[]'::jsonb),
      'phones',coalesce((select jsonb_agg(distinct v) from jsonb_array_elements_text(coalesce(m->'phones','[]'::jsonb)||jsonb_build_array(ph)) v where v is not null and v<>''),'[]'::jsonb));
    update public.testing_workspace_meta set payload=m,updated_at=now() where kind='client' and entity_id=cid;
    perform public.testing_client_add_vehicles(cid,jsonb_build_array(vehicle));
  end if;
  select x->>'id' into vid from jsonb_array_elements(public.testing_client_vehicles(cid)) x
    where lower(trim(x->>'name'))=lower(trim(p_client->>'vehicle')) limit 1;
  perform public.testing_workspace_apply(jsonb_build_array(jsonb_build_object('kind','booking','op','create',
    'id',p_booking->>'id','value',p_booking||jsonb_build_object('clientId',cid,'vehicleId',coalesce(vid,vehicle->>'id')))));
end;
$$;
revoke all on function public.testing_keep_reentry_contacts_in_metadata(),public.testing_log_reentry_booking(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.testing_log_reentry_booking(jsonb,jsonb) to service_role;

-- Run only after the owner has reviewed the new group and resolved legacy conflicts.
create or replace function public.testing_promote_reentry_clients() returns integer
language plpgsql set search_path=public,pg_temp as $$
declare r record; e text; ph text; promoted integer:=0;
begin
  perform pg_advisory_xact_lock(731849205);
  for r in select entity_id,payload from public.testing_workspace_meta
      where kind='client' and payload->>'reentry'='true' order by entity_id loop
    for e in select distinct lower(trim(x)) from (
      select r.payload->>'email' x union all select jsonb_array_elements_text(coalesce(r.payload->'emails','[]'::jsonb))
    ) q where coalesce(trim(x),'')<>'' loop
      if exists(select 1 from public.customer where id::text<>r.entity_id and lower(trim(email))=e)
        or exists(select 1 from public.testing_client_contacts where kind='email' and value=e and client_id<>r.entity_id) then
        raise exception 'Re-entry contact conflict'; end if;
    end loop;
    for ph in select distinct public.testing_phone_key(x) from (
      select r.payload->>'phone' x union all select jsonb_array_elements_text(coalesce(r.payload->'phones','[]'::jsonb))
    ) q where public.testing_phone_key(x)<>'' loop
      if exists(select 1 from public.customer where id::text<>r.entity_id and public.testing_phone_key(phone)=ph)
        or exists(select 1 from public.testing_client_contacts where kind='phone' and value=ph and client_id<>r.entity_id) then
        raise exception 'Re-entry contact conflict'; end if;
    end loop;
    update public.testing_workspace_meta set payload=payload||'{"reentry":false}'::jsonb,updated_at=now()
      where kind='client' and entity_id=r.entity_id;
    update public.customer set email=nullif(r.payload->>'email',''),phone=nullif(r.payload->>'phone','') where id::text=r.entity_id;
    perform public.testing_workspace_register_contacts(r.entity_id,r.payload||'{"reentry":false}'::jsonb);
    promoted:=promoted+1;
  end loop;
  return promoted;
end;
$$;
revoke all on function public.testing_promote_reentry_clients() from public,anon,authenticated;
grant execute on function public.testing_promote_reentry_clients() to service_role;
