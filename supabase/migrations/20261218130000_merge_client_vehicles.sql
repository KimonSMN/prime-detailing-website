-- Merge selected vehicles without changing the booking records' other details.
create or replace function public.testing_merge_client_vehicles(
  p_client_id text, p_vehicle_ids text[], p_name text
) returns void language plpgsql set search_path = public, pg_temp as $$
declare
  meta jsonb; vehicles jsonb; chosen jsonb; remaining jsonb; merged jsonb;
  source jsonb; source_names text[] := '{}'; seen text[] := '{}';
  color_value text := ''; plate_value text := ''; notes_value text := '';
  cid text; latest_vehicle text; target_id text; row_booking record; booking_meta jsonb;
  clean_name text := trim(p_name);
begin
  if clean_name is null or length(clean_name) not between 1 and 200
    or coalesce(array_length(p_vehicle_ids,1),0) < 2
    or (select count(distinct x) from unnest(p_vehicle_ids) x) <> array_length(p_vehicle_ids,1)
  then raise exception 'Invalid vehicle selection'; end if;
  perform pg_advisory_xact_lock(731849205);
  select id::text into cid from public.customer where id::text=p_client_id for update;
  if cid is null then raise exception 'Client not found'; end if;
  select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=cid for update;
  if coalesce(meta->>'deleted','false')='true' then raise exception 'Client was deleted'; end if;
  select vehicle_info into latest_vehicle from public.booking
    where customer_id::text=cid and vehicle_info is not null order by preferred_at desc limit 1;
  meta := coalesce(meta,'{}'::jsonb);
  vehicles := coalesce(meta->'vehicles', case when coalesce(meta->>'vehicle',latest_vehicle,'') <> ''
    then jsonb_build_array(jsonb_build_object('id','legacy-'||cid,'name',coalesce(meta->>'vehicle',latest_vehicle),
      'color','','plate','','notes','')) else '[]'::jsonb end);
  select coalesce(jsonb_agg(v order by ord) filter (where v->>'id'=any(p_vehicle_ids)), '[]'::jsonb),
    coalesce(jsonb_agg(v order by ord) filter (where not (v->>'id'=any(p_vehicle_ids))), '[]'::jsonb)
    into chosen, remaining
    from jsonb_array_elements(vehicles) with ordinality as x(v,ord);
  if jsonb_array_length(chosen) <> array_length(p_vehicle_ids,1) then raise exception 'Vehicle selection changed; refresh and try again'; end if;
  target_id := chosen->0->>'id';
  for source in select * from jsonb_array_elements(chosen) loop
    source_names := array_append(source_names, lower(trim(source->>'name')));
    if color_value = '' then color_value := coalesce(source->>'color','');
    elsif coalesce(source->>'color','') <> '' and color_value <> source->>'color' then
      notes_value := concat_ws(E'\n', nullif(notes_value,''), 'Color ('||(source->>'name')||'): '||(source->>'color'));
    end if;
    if plate_value = '' then plate_value := coalesce(source->>'plate','');
    elsif coalesce(source->>'plate','') <> '' and plate_value <> source->>'plate' then
      notes_value := concat_ws(E'\n', nullif(notes_value,''), 'Plate ('||(source->>'name')||'): '||(source->>'plate'));
    end if;
    if coalesce(source->>'notes','') <> '' then
      notes_value := concat_ws(E'\n', nullif(notes_value,''), source->>'notes');
    end if;
  end loop;
  if length(notes_value) > 5000 or length(color_value)>100 or length(plate_value)>100 then
    raise exception 'Combined vehicle details are too long';
  end if;
  merged := jsonb_build_object('id',target_id,'name',clean_name,'color',color_value,'plate',plate_value,'notes',notes_value);
  -- Keep the merged vehicle at the position of its first selected entry.
  select coalesce(jsonb_agg(case when v->>'id'=target_id then merged else v end order by ord)
    filter (where v->>'id'=target_id or not (v->>'id'=any(p_vehicle_ids))), '[]'::jsonb)
    into vehicles from jsonb_array_elements(vehicles) with ordinality as x(v,ord);
  meta := meta || jsonb_build_object('vehicles',vehicles,'vehicle',vehicles->0->>'name');
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,meta)
    on conflict (kind,entity_id) do update set payload=excluded.payload,updated_at=now();
  for row_booking in
    select b.id::text as id,b.vehicle_info,m.payload from public.booking b
      left join public.testing_workspace_meta m on m.kind='booking' and m.entity_id=b.id::text
      where b.customer_id::text=cid
  loop
    booking_meta := coalesce(row_booking.payload,'{}'::jsonb);
    if booking_meta->>'vehicleId'=any(p_vehicle_ids) or (
      coalesce(booking_meta->>'vehicleId','')='' and
      lower(trim(coalesce(row_booking.vehicle_info,booking_meta->>'vehicleName','')))=any(source_names) and
      not exists(select 1 from jsonb_array_elements(remaining) v where lower(trim(v->>'name'))=
        lower(trim(coalesce(row_booking.vehicle_info,booking_meta->>'vehicleName','')))))
    then
      update public.booking set vehicle_info=clean_name where id::text=row_booking.id;
      insert into public.testing_workspace_meta(kind,entity_id,payload)
        values('booking',row_booking.id,booking_meta || jsonb_build_object('vehicleId',target_id,'vehicleName',clean_name))
        on conflict (kind,entity_id) do update set payload=excluded.payload,updated_at=now();
    end if;
  end loop;
end;
$$;
revoke all on function public.testing_merge_client_vehicles(text,text[],text) from public, anon, authenticated;
grant execute on function public.testing_merge_client_vehicles(text,text[],text) to service_role;
