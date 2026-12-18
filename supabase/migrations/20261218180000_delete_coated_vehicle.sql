-- Explicit vehicle deletion removes its coating reminders while preserving visit history.
create or replace function public.testing_delete_client_vehicle(p_client_id text, p_vehicle_id text)
returns void language plpgsql set search_path=public,pg_temp as $$
declare vehicles jsonb; remaining jsonb; vehicle jsonb; meta jsonb; booking_row record;
begin
  perform pg_advisory_xact_lock(731849205);
  if not exists(select 1 from public.customer where id::text=p_client_id)
    or exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=p_client_id and payload->>'deleted'='true')
    then raise exception 'Vehicle not found'; end if;
  vehicles:=public.testing_client_vehicles(p_client_id);
  select v into vehicle from jsonb_array_elements(vehicles) v where v->>'id'=p_vehicle_id limit 1;
  if vehicle is null then raise exception 'Vehicle not found'; end if;
  select coalesce(jsonb_agg(v order by ord),'[]'::jsonb) into remaining
    from jsonb_array_elements(vehicles) with ordinality as x(v,ord) where v->>'id'<>p_vehicle_id;

  -- Keep the vehicle name on visits that referenced the removed profile vehicle.
  for booking_row in select m.entity_id,m.payload from public.testing_workspace_meta m
    join public.booking b on b.id::text=m.entity_id
    where m.kind='booking' and b.customer_id::text=p_client_id and m.payload->>'vehicleId'=p_vehicle_id
  loop
    update public.booking set vehicle_info=coalesce(nullif(vehicle_info,''),vehicle->>'name')
      where id::text=booking_row.entity_id;
    update public.testing_workspace_meta set payload=(booking_row.payload - 'vehicleId') ||
      jsonb_build_object('vehicleName',coalesce(nullif(booking_row.payload->>'vehicleName',''),vehicle->>'name')),
      updated_at=now() where kind='booking' and entity_id=booking_row.entity_id;
  end loop;
  delete from public.testing_vehicle_coatings where client_id::text=p_client_id and vehicle_id=p_vehicle_id;
  select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=p_client_id;
  meta:=coalesce(meta,'{}'::jsonb) || jsonb_build_object('vehicles',remaining,'vehicle',coalesce(remaining->0->>'name',''));
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',p_client_id,meta)
    on conflict(kind,entity_id) do update set payload=excluded.payload,updated_at=now();
end;
$$;
revoke all on function public.testing_delete_client_vehicle(text,text) from public,anon,authenticated;
grant execute on function public.testing_delete_client_vehicle(text,text) to service_role;
