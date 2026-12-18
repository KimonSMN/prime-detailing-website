-- Run after the visit-coating migration. All fixture changes are rolled back.
begin;
do $test$
declare cid text:=gen_random_uuid()::text; vid text:=gen_random_uuid()::text; bid text:=gen_random_uuid()::text;
  c public.customer%rowtype; b public.booking%rowtype; changes jsonb;
begin
  select * into c from jsonb_populate_record(null::public.customer,jsonb_build_object(
    'id',cid,'full_name','Visit test '||cid,'email',cid||'@example.invalid','phone',''));
  insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,
    jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',vid,'name','Volvo XC40','color','','plate','','notes',''))));
  select * into b from jsonb_populate_record(null::public.booking,jsonb_build_object(
    'id',bid,'customer_id',cid,'preferred_at','2025-01-15T10:00:00Z','status','completed','vehicle_info','Volvo XC40','notes','Original'));
  insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
    values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes);
  changes:=jsonb_build_array(jsonb_build_object('kind','booking','op','update','id',bid,'value',
    jsonb_build_object('id',bid,'clientId',cid,'vehicleId',vid,'vehicleName','Volvo XC40','service','Ceramic coating',
      'status','Completed','preferredAt','2025-01-15T10:00:00Z','durationMinutes',60,'capacity',1,'allowOverlap',true,
      'price',300,'notes','Original','coatingTypesToLog',jsonb_build_array('Paint / exterior','Wheels'))));
  perform public.testing_apply_visit_coatings(changes);
  perform public.testing_apply_visit_coatings(changes);
  if (select count(*) from public.testing_vehicle_coatings where source_booking_id=bid::uuid and vehicle_id=vid
      and applied_on='2025-01-15' and next_due='2025-07-15')<>2 then raise exception 'Coatings missing or duplicated'; end if;
  if exists(select 1 from public.testing_workspace_meta where kind='booking' and entity_id=bid and payload ? 'coatingTypesToLog')
    then raise exception 'Transient data stored'; end if;
end;
$test$;
rollback;
