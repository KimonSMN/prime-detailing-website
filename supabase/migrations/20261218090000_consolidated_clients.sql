-- Preserve historical bookings when an obsolete client profile is removed.
alter table public.booking alter column customer_id drop not null;

create table if not exists public.testing_client_consolidation_backups (
  id text primary key,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists public.testing_ignored_contacts (
  kind text not null check (kind in ('email','phone')),
  value text not null,
  primary key (kind,value)
);
alter table public.testing_client_consolidation_backups enable row level security;
alter table public.testing_ignored_contacts enable row level security;
revoke all on public.testing_client_consolidation_backups, public.testing_ignored_contacts from public,anon,authenticated;
grant all on public.testing_client_consolidation_backups, public.testing_ignored_contacts to service_role;

-- Shared booking contacts must never identify a client on their own.
create or replace function public.testing_workspace_register_contacts(p_id text, p jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare val text;
begin
  if coalesce(p->>'reentry','false')='true' or exists(select 1 from public.testing_workspace_meta
      where kind='client' and entity_id=p_id and payload->>'reentry'='true') then return; end if;
  for val in select lower(trim(x)) from (
    select p->>'email' x union all select jsonb_array_elements_text(coalesce(p->'emails','[]'::jsonb))
  ) q loop
    if coalesce(val,'')<>'' and not exists(select 1 from public.testing_ignored_contacts where kind='email' and value=val) then
      insert into public.testing_client_contacts(kind,value,client_id) values('email',val,p_id) on conflict do nothing;
    end if;
  end loop;
  for val in select public.testing_phone_key(x) from (
    select p->>'phone' x union all select jsonb_array_elements_text(coalesce(p->'phones','[]'::jsonb))
  ) q loop
    if coalesce(val,'')<>'' and not exists(select 1 from public.testing_ignored_contacts where kind='phone' and value=val) then
      insert into public.testing_client_contacts(kind,value,client_id) values('phone',val,p_id) on conflict do nothing;
    end if;
  end loop;
end;
$$;
revoke all on function public.testing_workspace_register_contacts(text,jsonb) from public,anon,authenticated;
grant execute on function public.testing_workspace_register_contacts(text,jsonb) to service_role;

create or replace function public.testing_workspace_resolve_client(p jsonb, p_new_id text default null) returns text
language plpgsql set search_path = public, pg_temp as $$
declare cid text; e text := lower(trim(coalesce(p->>'email','')));
  ph text := public.testing_phone_key(p->>'phone'); c public.customer%rowtype;
  meta jsonb; vehicles jsonb; val_vehicle text; raw_e text := lower(trim(coalesce(p->>'email',''))); raw_ph text := coalesce(p->>'phone',''); incoming jsonb := coalesce(p->'vehicles','[]'::jsonb);
begin
  perform pg_advisory_xact_lock(731849205);
  if exists(select 1 from public.testing_ignored_contacts where kind='email' and value=e) then e:=''; end if;
  if exists(select 1 from public.testing_ignored_contacts where kind='phone' and value=ph) then ph:=''; end if;
  p := p || jsonb_build_object('email',nullif(e,''),'phone',nullif(ph,''),
    'emails',case when e='' then '[]'::jsonb else coalesce(p->'emails','[]'::jsonb) end,
    'phones',case when ph='' then '[]'::jsonb else coalesce(p->'phones','[]'::jsonb) end);
  if jsonb_array_length(incoming)=0 and coalesce(trim(p->>'vehicle'),'') <> '' then
    incoming := jsonb_build_array(jsonb_build_object('id',gen_random_uuid()::text,'name',p->>'vehicle',
      'color','','plate','','notes',''));
  end if;
  if e <> '' then
    select id::text into cid from public.customer where lower(trim(email))=e order by id::text limit 1;
    if cid is null then select client_id into cid from public.testing_client_contacts where kind='email' and value=e; end if;
  end if;
  if cid is null and ph <> '' then
    select id::text into cid from public.customer where public.testing_phone_key(phone)=ph order by id::text limit 1;
    if cid is null then select client_id into cid from public.testing_client_contacts where kind='phone' and value=ph; end if;
  end if;
  if cid is null then
    select min(id::text) into cid from public.customer
      where lower(regexp_replace(trim(full_name),'\s+',' ','g'))=lower(regexp_replace(trim(p->>'name'),'\s+',' ','g'))
        and not exists(select 1 from public.testing_workspace_meta m where m.kind='client' and m.entity_id=customer.id::text and m.payload->>'deleted'='true')
      having count(*)=1;
  end if;
  if cid is null then
    cid := coalesce(p_new_id,gen_random_uuid()::text);
    select * into c from jsonb_populate_record(null::public.customer, jsonb_build_object(
      'id',cid,'full_name',p->>'name','email',nullif(e,''),'phone',nullif(ph,'')));
    insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
    insert into public.testing_workspace_meta(kind,entity_id,payload)
      values('client',cid,jsonb_build_object('vehicle',coalesce(p->>'vehicle',''),'vehicles',incoming,
        'fallbackEmail',case when e='' then raw_e else '' end,'fallbackPhone',case when ph='' then raw_ph else '' end))
      on conflict (kind,entity_id) do nothing;
  elsif jsonb_array_length(incoming)>0 then
    select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=cid;
    if meta is null then
      select vehicle_info into val_vehicle from public.booking where customer_id::text=cid and vehicle_info is not null order by preferred_at desc limit 1;
      meta := jsonb_build_object('vehicle',coalesce(val_vehicle,p->>'vehicle',''),'vehicles',
        case when val_vehicle is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object(
          'id','legacy-' || cid,'name',val_vehicle,'color','','plate','','notes','')) end);
    end if;
    vehicles := coalesce(meta->'vehicles','[]'::jsonb);
    if not exists (select 1 from jsonb_array_elements(vehicles) v where lower(trim(v->>'name'))=lower(trim(coalesce(p->>'vehicle','')))) then
      vehicles := vehicles || incoming;
    end if;
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,jsonb_set(meta,'{vehicles}',vehicles))
      on conflict (kind,entity_id) do update set payload=excluded.payload,updated_at=now();
  end if;
  perform public.testing_workspace_register_contacts(cid,p);
  return cid;
end;
$$;

revoke all on function public.testing_workspace_resolve_client(jsonb,text) from public,anon,authenticated;
grant execute on function public.testing_workspace_resolve_client(jsonb,text) to service_role;

create or replace function public.testing_log_completed_booking(p_client jsonb, p_booking jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare hits text[]; cid text; cid_vehicle_id text; e text := nullif(lower(trim(p_client->>'email')),'');
  ph text := nullif(public.testing_phone_key(p_client->>'phone'),''); v jsonb;
begin
  if exists(select 1 from public.testing_ignored_contacts where kind='email' and value=e) then e:=null; end if;
  if exists(select 1 from public.testing_ignored_contacts where kind='phone' and value=ph) then ph:=null; end if;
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
  cid := public.testing_workspace_resolve_client(p_client,p_client->>'id');
  update public.customer set email=coalesce(nullif(email,''),e),phone=coalesce(nullif(phone,''),ph) where id::text=cid;
  v := jsonb_build_object('id',p_client->>'vehicleId','name',p_client->>'vehicle','color','','plate','','notes','');
  perform public.testing_client_add_vehicles(cid,jsonb_build_array(v));
  select x->>'id' into cid_vehicle_id from jsonb_array_elements(public.testing_client_vehicles(cid)) x
    where lower(trim(x->>'name'))=lower(trim(p_client->>'vehicle')) limit 1;
  perform public.testing_workspace_apply(jsonb_build_array(jsonb_build_object('kind','booking','op','create',
    'id',p_booking->>'id','value',p_booking || jsonb_build_object('clientId',cid,'vehicleId',coalesce(cid_vehicle_id,v->>'id')))));
end;
$$;
revoke all on function public.testing_log_completed_booking(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.testing_log_completed_booking(jsonb,jsonb) to service_role;
