-- Run after the annual maintenance migration. All fixture changes are rolled back.
begin;
do $test$
declare cid text:=gen_random_uuid()::text; vid text:=gen_random_uuid()::text; bid text:=gen_random_uuid()::text;
  short_id uuid:=gen_random_uuid(); long_id uuid:=gen_random_uuid(); c public.customer%rowtype;
  b public.booking%rowtype; changes jsonb; v jsonb;
begin
  if not exists(select 1 from public.testing_workspace_meta where kind='catalog'
    and entity_id='c0a71000-0000-4000-8000-000000000001' and payload->>'enabled'='false'
    and payload->>'adminOnly'='true') then raise exception 'Service visibility incorrect'; end if;
  select * into c from jsonb_populate_record(null::public.customer,jsonb_build_object(
    'id',cid,'full_name','Annual test '||cid,'email',cid||'@example.invalid','phone',''));
  insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,
    jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',vid,'name','Volvo XC40','color','','plate','','notes',''))));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',short_id,
    'clientId',cid,'vehicleId',vid,'coatingType','Paint / exterior','appliedOn','2025-01-15','notes','','longevityMinMonths',9));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',long_id,
    'clientId',cid,'vehicleId',vid,'coatingType','Wheels','appliedOn','2025-01-15','notes','','longevityMinMonths',36));
  select * into b from jsonb_populate_record(null::public.booking,jsonb_build_object(
    'id',bid,'customer_id',cid,'preferred_at','2025-06-15T10:00:00Z','status','completed','vehicle_info','Volvo XC40','notes',''));
  insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
    values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes);
  v:=jsonb_build_object('id',bid,'clientId',cid,'vehicleId',vid,'vehicleName','Volvo XC40','service','Coating annual maintenance',
    'serviceId','c0a71000-0000-4000-8000-000000000001','status','Completed','preferredAt','2025-06-15T10:00:00Z',
    'durationMinutes',60,'capacity',1,'allowOverlap',true,'price',100,'servicePrice',100,'notes','',
    'maintenanceCoatingIds',jsonb_build_array(short_id,long_id));
  changes:=jsonb_build_array(jsonb_build_object('kind','booking','op','update','id',bid,'value',v));
  perform public.testing_apply_visit_coatings(changes);
  perform public.testing_apply_visit_coatings(changes);
  if (select count(*) from public.testing_coating_annual_visits where booking_id=bid::uuid)<>2 then raise exception 'Duplicate annual visits'; end if;
  if not exists(select 1 from public.testing_vehicle_coatings where id=long_id and next_due='2026-06-15'
    and annual_maintained_on='2025-06-15') then raise exception 'Annual reminder missing'; end if;
  if not exists(select 1 from public.testing_vehicle_coatings where id=short_id and next_due='2026-06-15'
    and (applied_on+make_interval(months=>longevity_min_months))::date<next_due) then raise exception 'Expiry boundary incorrect'; end if;
  v:=v || jsonb_build_object('status','Confirmed');
  perform public.testing_apply_visit_coatings(jsonb_build_array(jsonb_build_object('kind','booking','op','update','id',bid,'value',v)));
  if exists(select 1 from public.testing_coating_annual_visits where booking_id=bid::uuid)
    or not exists(select 1 from public.testing_vehicle_coatings where id=long_id and next_due='2025-07-15')
    then raise exception 'Reversal did not restore original reminder'; end if;
end;
$test$;
rollback;
