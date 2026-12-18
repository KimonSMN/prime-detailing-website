-- Run after the coating preset migration. All fixture changes are rolled back.
begin;
do $test$
declare cid text:=gen_random_uuid()::text; vid text:=gen_random_uuid()::text; bid text:=gen_random_uuid()::text;
  coating uuid:=gen_random_uuid(); c public.customer%rowtype; b public.booking%rowtype; changes jsonb;
begin
  select * into c from jsonb_populate_record(null::public.customer,jsonb_build_object(
    'id',cid,'full_name','Longevity test '||cid,'email',cid||'@example.invalid','phone',''));
  insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,
    jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',vid,'name','Volvo XC40','color','','plate','','notes',''))));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',coating,
    'clientId',cid,'vehicleId',vid,'coatingType','Glass','appliedOn','2025-01-15','notes','',
    'longevityMinMonths',24,'longevityMaxMonths',60,'productName','Glass Pro'));
  if not exists(select 1 from public.testing_vehicle_coatings where id=coating and longevity_min_months=24
    and longevity_max_months=60 and product_name='Glass Pro' and next_due='2025-07-15') then raise exception 'Direct longevity missing'; end if;
  insert into public.testing_coating_presets(name,longevity_months) values('Preset '||cid,36);
  if not exists(select 1 from public.testing_coating_presets where name='Preset '||cid and longevity_months=36) then raise exception 'Preset missing'; end if;
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','update','id',coating,
    'clientId',cid,'vehicleId',vid,'coatingType','Glass','appliedOn','2025-01-15','notes','',
    'longevityMinMonths',null,'longevityMaxMonths',null));
  if not exists(select 1 from public.testing_vehicle_coatings where id=coating and longevity_min_months is null
    and longevity_max_months is null) then raise exception 'Longevity not cleared'; end if;
  begin
    perform public.testing_set_coating_longevity(coating,'{"longevityMinMonths":60,"longevityMaxMonths":24}');
    raise exception 'Invalid range accepted';
  exception when others then
    if sqlerrm<>'Invalid coating longevity' then raise; end if;
  end;
  select * into b from jsonb_populate_record(null::public.booking,jsonb_build_object(
    'id',bid,'customer_id',cid,'preferred_at','2025-01-15T10:00:00Z','status','completed','vehicle_info','Volvo XC40','notes','Original'));
  insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
    values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes);
  changes:=jsonb_build_array(jsonb_build_object('kind','booking','op','update','id',bid,'value',
    jsonb_build_object('id',bid,'clientId',cid,'vehicleId',vid,'vehicleName','Volvo XC40','service','Ceramic coating',
      'status','Completed','preferredAt','2025-01-15T10:00:00Z','durationMinutes',60,'capacity',1,'allowOverlap',true,
      'price',300,'notes','Original','coatingTypesToLog',jsonb_build_array('Paint / exterior','Wheels'),
      'coatingLongevity',jsonb_build_object(
        'Paint / exterior',jsonb_build_object('longevityMinMonths',24,'longevityMaxMonths',60,'productName','Paint Pro'),
        'Wheels',jsonb_build_object('longevityMinMonths',18,'longevityMaxMonths',null,'productName','Wheel Pro')))));
  perform public.testing_apply_visit_coatings(changes);
  perform public.testing_apply_visit_coatings(changes);
  if not exists(select 1 from public.testing_vehicle_coatings where source_booking_id=bid::uuid and coating_type='Paint / exterior'
    and longevity_min_months=24 and longevity_max_months=60 and product_name='Paint Pro' and next_due='2025-07-15')
    or not exists(select 1 from public.testing_vehicle_coatings where source_booking_id=bid::uuid and coating_type='Wheels'
    and longevity_min_months=18 and longevity_max_months is null and product_name='Wheel Pro') then raise exception 'Visit longevity missing'; end if;
  if (select count(*) from public.testing_vehicle_coatings where source_booking_id=bid::uuid)<>2 then raise exception 'Duplicate coating'; end if;
  if exists(select 1 from public.testing_workspace_meta where kind='booking' and entity_id=bid
    and (payload ? 'coatingLongevity' or payload ? 'coatingTypesToLog')) then raise exception 'Transient data stored'; end if;
end;
$test$;
rollback;
