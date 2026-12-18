-- Run against a database with the merge migration installed. All fixtures roll back.
begin;
do $test$
declare
  cid text := gen_random_uuid()::text;
  bid1 text := gen_random_uuid()::text;
  bid2 text := gen_random_uuid()::text;
  bid3 text := gen_random_uuid()::text;
  bid text;
  c public.customer%rowtype;
  b public.booking%rowtype;
  payload jsonb;
begin
  select * into c from jsonb_populate_record(null::public.customer, jsonb_build_object(
    'id',cid,'full_name','Vehicle merge test','email',cid||'@example.invalid','phone',''));
  insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,
    jsonb_build_object('vehicles',jsonb_build_array(
      jsonb_build_object('id','a','name','Volvo XC40','color','Blue','plate','','notes','First note'),
      jsonb_build_object('id','b','name','volvo x C 40','color','','plate','ABC','notes','Second note'),
      jsonb_build_object('id','c','name','Toyota Yaris','color','','plate','','notes',''))));
  for bid in select unnest(array[bid1,bid2,bid3]) loop
    select * into b from jsonb_populate_record(null::public.booking, jsonb_build_object(
      'id',bid,'customer_id',cid,'preferred_at','2030-01-07T08:00:00Z','status','completed',
      'vehicle_info',case when bid=bid3 then 'Toyota Yaris' when bid=bid1 then 'Volvo XC40' else 'volvo x C 40' end,'notes','Original note'));
    insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
      values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes);
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('booking',bid,
      jsonb_build_object('vehicleId',case when bid=bid1 then 'a' when bid=bid2 then 'b' else 'c' end,'price',123));
  end loop;
  perform public.testing_merge_client_vehicles(cid,array['a','b'],'Volvo XC40');
  select m.payload into payload from public.testing_workspace_meta m where kind='client' and entity_id=cid;
  if jsonb_array_length(payload->'vehicles')<>2 or payload->'vehicles'->0->>'name'<>'Volvo XC40'
    or payload->'vehicles'->0->>'plate'<>'ABC' or position('Second note' in payload->'vehicles'->0->>'notes')=0
    then raise exception 'Vehicle details were not preserved'; end if;
  if (select count(*) from public.booking where customer_id::text=cid and vehicle_info='Volvo XC40' and notes='Original note')<>2
    then raise exception 'Booking history was not preserved'; end if;
  if (select count(*) from public.testing_workspace_meta m where m.kind='booking' and m.entity_id in (bid2,bid3) and m.payload->>'price'='123')<>2
    then raise exception 'Booking metadata was not preserved'; end if;
end;
$test$;
rollback;
