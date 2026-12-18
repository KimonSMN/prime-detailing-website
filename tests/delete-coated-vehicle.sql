-- Run after the deletion migration. All fixture changes are rolled back.
begin;
do $test$
declare cid text:=gen_random_uuid()::text; vid text:=gen_random_uuid()::text; other_vid text:=gen_random_uuid()::text;
  bid text:=gen_random_uuid()::text; coating uuid:=gen_random_uuid(); c public.customer%rowtype; b public.booking%rowtype;
begin
  select * into c from jsonb_populate_record(null::public.customer,jsonb_build_object(
    'id',cid,'full_name','Vehicle deletion test','email',cid||'@example.invalid','phone',''));
  insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,
    jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',vid,'name','Volvo'),
      jsonb_build_object('id',other_vid,'name','BMW')),'vehicle','Volvo'));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',coating,
    'clientId',cid,'vehicleId',vid,'coatingType','Glass','appliedOn','2025-01-15','notes',''));
  select * into b from jsonb_populate_record(null::public.booking,jsonb_build_object(
    'id',bid,'customer_id',cid,'preferred_at','2025-01-15T10:00:00Z','status','completed','vehicle_info','','notes','Original'));
  insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
    values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('booking',bid,jsonb_build_object('vehicleId',vid));
  perform public.testing_delete_client_vehicle(cid,vid);
  if exists(select 1 from public.testing_vehicle_coatings where id=coating)
    or jsonb_array_length(public.testing_client_vehicles(cid))<>1
    or public.testing_client_vehicles(cid)->0->>'id'<>other_vid then raise exception 'Vehicle or coating removal failed'; end if;
  if not exists(select 1 from public.booking where id=bid::uuid and vehicle_info='Volvo' and notes='Original')
    or not exists(select 1 from public.testing_workspace_meta where kind='booking' and entity_id=bid
      and payload->>'vehicleName'='Volvo' and not (payload ? 'vehicleId')) then raise exception 'Visit history lost'; end if;
  begin
    perform public.testing_delete_client_vehicle(cid,vid);
    raise exception 'Missing vehicle accepted';
  exception when others then if sqlerrm<>'Vehicle not found' then raise; end if;
  end;
end;
$test$;
rollback;
