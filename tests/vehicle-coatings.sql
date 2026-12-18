-- Run after the coating migration. All fixture changes are rolled back.
begin;
do $test$
declare a text:=gen_random_uuid()::text; b text:=gen_random_uuid()::text;
  x text:=gen_random_uuid()::text; y text:=gen_random_uuid()::text;
  c1 text:=gen_random_uuid()::text; c2 text:=gen_random_uuid()::text; c3 text:=gen_random_uuid()::text;
  cid text; cust public.customer%rowtype;
begin
  foreach cid in array array[a,b] loop
    select * into cust from jsonb_populate_record(null::public.customer,jsonb_build_object(
      'id',cid,'full_name','Coating test '||cid,'email',cid||'@example.invalid','phone',''));
    insert into public.customer(id,full_name,email,phone) values(cust.id,cust.full_name,cust.email,cust.phone);
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,
      jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',case when cid=a then x else y end,
        'name',case when cid=a then 'Volvo XC40' else 'Toyota Yaris' end,'color','','plate','','notes',''))));
  end loop;
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',c1,'clientId',a,'vehicleId',x,
    'coatingType','Paint / exterior','appliedOn','2024-08-31','notes','Paint'));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',c2,'clientId',a,'vehicleId',x,
    'coatingType','Wheels','appliedOn','2024-09-01','notes','Wheels'));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',c3,'clientId',b,'vehicleId',y,
    'coatingType','Glass','appliedOn','2024-09-01','notes','Glass'));
  if not exists(select 1 from public.testing_vehicle_coatings where id=c1::uuid and next_due='2025-02-28') then raise exception 'Month end not clamped'; end if;
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','contacted','id',c1,'date','2025-01-15'));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','maintained','id',c1,'date','2025-01-31'));
  if not exists(select 1 from public.testing_vehicle_coatings where id=c1::uuid and next_due='2025-07-31'
    and last_contacted_on='2025-01-15' and jsonb_array_length(events)=2) then raise exception 'Maintenance schedule not advanced'; end if;
  perform public.testing_merge_matching_clients(a,array[b]);
  if not exists(select 1 from public.testing_vehicle_coatings where id=c3::uuid and client_id=a::uuid and vehicle_id=y)
    then raise exception 'Client merge lost coating'; end if;
  perform public.testing_merge_client_vehicles(a,array[x,y],'Combined vehicle');
  if (select count(*) from public.testing_vehicle_coatings where client_id=a::uuid and vehicle_id=x)<>3
    then raise exception 'Vehicle merge lost coating'; end if;
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','delete','id',c2));
  if exists(select 1 from public.testing_vehicle_coatings where id=c2::uuid) then raise exception 'Delete failed'; end if;
end;
$test$;
rollback;
