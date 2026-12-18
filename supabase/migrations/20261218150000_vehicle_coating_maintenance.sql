-- Coating records are independent of vehicle notes and survive client/vehicle merges.
create table if not exists public.testing_vehicle_coatings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.customer(id) on delete cascade,
  vehicle_id text not null,
  coating_type text not null check (length(trim(coating_type)) between 1 and 100),
  applied_on date not null,
  last_maintained_on date,
  last_contacted_on date,
  notes text not null default '' check (length(notes)<=5000),
  events jsonb not null default '[]'::jsonb,
  next_due date generated always as ((coalesce(last_maintained_on,applied_on) + interval '6 months')::date) stored,
  updated_at timestamptz not null default now(),
  check (last_maintained_on is null or last_maintained_on>=applied_on),
  check (jsonb_typeof(events)='array')
);
create index if not exists testing_vehicle_coatings_due_idx on public.testing_vehicle_coatings(next_due);
create index if not exists testing_vehicle_coatings_client_idx on public.testing_vehicle_coatings(client_id);
alter table public.testing_vehicle_coatings enable row level security;
revoke all on public.testing_vehicle_coatings from public,anon,authenticated;
grant all on public.testing_vehicle_coatings to service_role;

create or replace function public.testing_change_vehicle_coating(p_action jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare op text:=p_action->>'action'; id_value uuid:=(p_action->>'id')::uuid;
  cid uuid; vid text; applied date; event_date date; today date:=(now() at time zone 'Europe/Athens')::date;
  current_row public.testing_vehicle_coatings%rowtype;
begin
  perform pg_advisory_xact_lock(731849205);
  if op in ('update','delete','contacted','maintained') then
    select * into current_row from public.testing_vehicle_coatings where id=id_value for update;
    if not found then raise exception 'Coating not found'; end if;
  end if;
  if op='delete' then
    delete from public.testing_vehicle_coatings where id=id_value;
  elsif op in ('create','update') then
    cid:=(p_action->>'clientId')::uuid; vid:=p_action->>'vehicleId'; applied:=(p_action->>'appliedOn')::date;
    if applied is null or applied>today or coalesce(trim(p_action->>'coatingType'),'')=''
      or length(trim(p_action->>'coatingType'))>100 or length(coalesce(p_action->>'notes',''))>5000
      or not exists(select 1 from public.customer where id=cid)
      or not exists(select 1 from jsonb_array_elements(public.testing_client_vehicles(cid::text)) v where v->>'id'=vid)
      or exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=cid::text and payload->>'deleted'='true')
      or (op='update' and (current_row.client_id<>cid or current_row.vehicle_id<>vid or
        (current_row.last_maintained_on is not null and current_row.last_maintained_on<applied)))
    then raise exception 'Invalid coating details'; end if;
    if op='create' then
      insert into public.testing_vehicle_coatings(id,client_id,vehicle_id,coating_type,applied_on,notes)
        values(id_value,cid,vid,trim(p_action->>'coatingType'),applied,coalesce(p_action->>'notes',''));
    else
      update public.testing_vehicle_coatings set coating_type=trim(p_action->>'coatingType'),applied_on=applied,
        notes=coalesce(p_action->>'notes',''),updated_at=now() where id=id_value;
    end if;
  elsif op in ('contacted','maintained') then
    event_date:=(p_action->>'date')::date;
    if event_date is null or event_date>today or event_date<current_row.applied_on
      or (op='maintained' and current_row.last_maintained_on is not null and event_date<current_row.last_maintained_on)
      then raise exception 'Invalid coating event date'; end if;
    update public.testing_vehicle_coatings set
      last_contacted_on=case when op='contacted' then greatest(last_contacted_on,event_date) else last_contacted_on end,
      last_maintained_on=case when op='maintained' then event_date else last_maintained_on end,
      events=events || jsonb_build_array(jsonb_build_object('type',op,'date',event_date)),updated_at=now()
      where id=id_value;
  else raise exception 'Invalid coating action'; end if;
end;
$$;

-- Explicit vehicle merges move every coating to the surviving vehicle.
alter function public.testing_merge_client_vehicles(text,text[],text) rename to testing_merge_client_vehicles_base;
create function public.testing_merge_client_vehicles(p_client_id text,p_vehicle_ids text[],p_name text)
returns void language plpgsql set search_path=public,pg_temp as $$
declare survivor text;
begin
  perform pg_advisory_xact_lock(731849205);
  select v->>'id' into survivor from jsonb_array_elements(public.testing_client_vehicles(p_client_id))
    with ordinality as x(v,ord) where v->>'id'=any(p_vehicle_ids) order by ord limit 1;
  perform public.testing_merge_client_vehicles_base(p_client_id,p_vehicle_ids,p_name);
  update public.testing_vehicle_coatings set vehicle_id=survivor,updated_at=now()
    where client_id::text=p_client_id and vehicle_id=any(p_vehicle_ids);
end;
$$;

-- Client merges reconcile vehicle IDs using the same name and plate rules as the workspace.
alter function public.testing_review_client(text,text,text) rename to testing_review_client_base;
create function public.testing_review_client(p_action text,p_source text,p_target text)
returns void language plpgsql set search_path=public,pg_temp as $$
declare source_vehicles jsonb; target_vehicles jsonb; coating record; src_vehicle jsonb; dst_vehicle jsonb;
begin
  perform pg_advisory_xact_lock(731849205);
  if p_action='merge' then source_vehicles:=public.testing_client_vehicles(p_source); end if;
  perform public.testing_review_client_base(p_action,p_source,p_target);
  if p_action='merge' then
    target_vehicles:=public.testing_client_vehicles(p_target);
    for coating in select id,vehicle_id from public.testing_vehicle_coatings where client_id::text=p_source loop
      select v into src_vehicle from jsonb_array_elements(source_vehicles) v where v->>'id'=coating.vehicle_id limit 1;
      select v into dst_vehicle from jsonb_array_elements(target_vehicles) v
        where lower(trim(v->>'name'))=lower(trim(src_vehicle->>'name'))
          and upper(trim(coalesce(v->>'plate','')))=upper(trim(coalesce(src_vehicle->>'plate',''))) limit 1;
      if dst_vehicle is null then raise exception 'Coating vehicle could not be matched'; end if;
      update public.testing_vehicle_coatings set client_id=p_target::uuid,vehicle_id=dst_vehicle->>'id',updated_at=now() where id=coating.id;
    end loop;
  end if;
end;
$$;

-- Prevent accidental orphaning when a vehicle is removed from a profile.
alter function public.testing_workspace_apply_matching(jsonb) rename to testing_workspace_apply_matching_base;
create function public.testing_workspace_apply_matching(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb;
begin
  perform pg_advisory_xact_lock(731849205);
  for ch in select * from jsonb_array_elements(p_changes) loop
    if ch->>'kind'='client' and ch->>'op'='delete' then
      delete from public.testing_vehicle_coatings where client_id::text=ch->>'id';
    elsif ch->>'kind'='client' and ch->>'op'='update' and jsonb_typeof(ch->'value'->'vehicles')='array' then
      if exists(select 1 from public.testing_vehicle_coatings c where c.client_id::text=ch->>'id'
        and not exists(select 1 from jsonb_array_elements(ch->'value'->'vehicles') v where v->>'id'=c.vehicle_id))
        then raise exception 'Vehicle has coating records'; end if;
    end if;
  end loop;
  perform public.testing_workspace_apply_matching_base(p_changes);
end;
$$;
revoke all on function public.testing_change_vehicle_coating(jsonb),public.testing_merge_client_vehicles(text,text[],text),
  public.testing_merge_client_vehicles_base(text,text[],text),public.testing_review_client(text,text,text),
  public.testing_review_client_base(text,text,text),public.testing_workspace_apply_matching(jsonb),
  public.testing_workspace_apply_matching_base(jsonb) from public,anon,authenticated;
grant execute on function public.testing_change_vehicle_coating(jsonb),public.testing_merge_client_vehicles(text,text[],text),
  public.testing_merge_client_vehicles_base(text,text[],text),public.testing_review_client(text,text,text),
  public.testing_review_client_base(text,text,text),public.testing_workspace_apply_matching(jsonb),
  public.testing_workspace_apply_matching_base(jsonb) to service_role;
