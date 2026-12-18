-- A coating can be traced to the completed visit that recorded it.
alter table public.testing_vehicle_coatings
  add column if not exists source_booking_id uuid references public.booking(id) on delete set null;
create index if not exists testing_vehicle_coatings_source_idx on public.testing_vehicle_coatings(source_booking_id);

create or replace function public.testing_apply_visit_coatings(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; clean jsonb:='[]'; logs jsonb:='[]'; item jsonb; typ text;
  bid uuid; cid uuid; vid text; vname text; visit_date date; existing_id uuid; meta jsonb; service_name text;
begin
  perform pg_advisory_xact_lock(731849205);
  for ch in select * from jsonb_array_elements(p_changes) loop
    v:=ch->'value';
    if ch->>'kind'='booking' and ch->>'op' in ('create','update') and jsonb_typeof(v->'coatingTypesToLog')='array'
      and jsonb_array_length(v->'coatingTypesToLog')>0 then
      if v->>'status'<>'Completed' then raise exception 'Visit coating requires a completed booking'; end if;
      logs:=logs || jsonb_build_array(jsonb_build_object('id',ch->>'id','types',v->'coatingTypesToLog'));
    end if;
    if ch->>'kind'='booking' and jsonb_typeof(v)='object' then
      ch:=ch || jsonb_build_object('value',v - 'coatingTypesToLog');
    end if;
    clean:=clean || jsonb_build_array(ch);
  end loop;
  perform public.testing_workspace_apply_matching(clean);
  for item in select * from jsonb_array_elements(logs) loop
    bid:=(item->>'id')::uuid;
    select b.customer_id,b.vehicle_info,(b.preferred_at at time zone 'Europe/Athens')::date
      into cid,vname,visit_date from public.booking b where b.id=bid and b.status::text='completed';
    if cid is null or visit_date is null then raise exception 'Visit coating requires a linked completed booking'; end if;
    select payload into meta from public.testing_workspace_meta where kind='booking' and entity_id=bid::text;
    meta:=coalesce(meta,'{}'); service_name:=coalesce(meta->>'service','');
    vid:=nullif(meta->>'vehicleId','');
    if vid is not null and not exists(select 1 from jsonb_array_elements(public.testing_client_vehicles(cid::text)) x where x->>'id'=vid) then
      vid:=null;
    end if;
    if vid is null and coalesce(trim(vname),'')<>'' then
      select x->>'id' into vid from jsonb_array_elements(public.testing_client_vehicles(cid::text)) x
        where lower(trim(x->>'name'))=lower(trim(vname)) limit 1;
      if vid is null then
        vid:=gen_random_uuid()::text;
        perform public.testing_client_add_vehicles(cid::text,jsonb_build_array(jsonb_build_object(
          'id',vid,'name',trim(vname),'color','','plate','','notes','')));
      end if;
      insert into public.testing_workspace_meta(kind,entity_id,payload)
        values('booking',bid::text,meta || jsonb_build_object('vehicleId',vid))
        on conflict(kind,entity_id) do update set payload=excluded.payload,updated_at=now();
    end if;
    if vid is null then raise exception 'Visit coating requires a vehicle'; end if;
    for typ in select distinct trim(x) from jsonb_array_elements_text(item->'types') x loop
      if length(typ) not between 1 and 100 then raise exception 'Visit coating type invalid'; end if;
      if exists(select 1 from public.testing_vehicle_coatings where source_booking_id=bid and lower(coating_type)=lower(typ)) then continue; end if;
      select id into existing_id from public.testing_vehicle_coatings where client_id=cid and vehicle_id=vid
        and lower(coating_type)=lower(typ) and applied_on=visit_date order by id limit 1;
      if existing_id is not null then
        update public.testing_vehicle_coatings set source_booking_id=coalesce(source_booking_id,bid),updated_at=now() where id=existing_id;
        continue;
      end if;
      existing_id:=gen_random_uuid();
      perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',existing_id,
        'clientId',cid,'vehicleId',vid,'coatingType',typ,'appliedOn',visit_date,'notes','Logged from visit: '||service_name));
      update public.testing_vehicle_coatings set source_booking_id=bid where id=existing_id;
    end loop;
  end loop;
end;
$$;
revoke all on function public.testing_apply_visit_coatings(jsonb) from public,anon,authenticated;
grant execute on function public.testing_apply_visit_coatings(jsonb) to service_role;
