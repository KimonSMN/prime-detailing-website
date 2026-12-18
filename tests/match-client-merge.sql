-- All fixtures and changes are rolled back.
begin;
do $test$
declare a text:=gen_random_uuid()::text; b text:=gen_random_uuid()::text; c text:=gen_random_uuid()::text;
  bid text:=gen_random_uuid()::text; cust public.customer%rowtype; bk public.booking%rowtype; result jsonb; resolved text;
begin
  for resolved in select unnest(array[a,b,c]) loop
    select * into cust from jsonb_populate_record(null::public.customer,jsonb_build_object(
      'id',resolved,'full_name','Merge test '||resolved,'email',resolved||'@example.invalid','phone',''));
    insert into public.customer(id,full_name,email,phone) values(cust.id,cust.full_name,cust.email,cust.phone);
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',resolved,
      jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',resolved,'name',
        case when resolved=a then 'Toyota Yaris' when resolved=b then 'Toyota Supra' else 'Toyota Yaris' end,
        'color','','plate','','notes','note '||resolved))));
  end loop;
  select * into bk from jsonb_populate_record(null::public.booking,jsonb_build_object(
    'id',bid,'customer_id',b,'preferred_at','2030-01-07T08:00:00Z','status','completed','vehicle_info','Toyota Supra','notes','keep'));
  insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
    values(bk.id,bk.customer_id,bk.preferred_at,bk.status,bk.vehicle_info,bk.notes);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('booking',bid,jsonb_build_object('vehicleId',b,'price',123));
  perform public.testing_workspace_apply_matching(jsonb_build_array(jsonb_build_object('kind','client','op','update','id',a,
    'value',jsonb_build_object('id',a,'name','Merge test '||a,'email',b||'@example.invalid','phone','','vehicle','Toyota Yaris'))));
  if not exists(select 1 from public.booking where id::text=bid and customer_id::text=a and notes='keep') then raise exception 'Booking not moved'; end if;
  select payload into result from public.testing_workspace_meta where kind='client' and entity_id=a;
  if jsonb_array_length(result->'vehicles')<>2 then raise exception 'Vehicles lost'; end if;
  if not exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=b and payload->>'mergedInto'=a) then raise exception 'Source not merged'; end if;
  resolved:=public.testing_workspace_resolve_client(jsonb_build_object('name','Merge test '||a,'email',c||'@example.invalid','phone',''));
  if resolved<>a and resolved<>c then raise exception 'Unexpected resolution'; end if;
  if not exists(select 1 from public.booking b join public.testing_workspace_meta m
      on m.kind='booking' and m.entity_id=b.id::text
      where b.id::text=bid and b.customer_id::text=resolved and m.payload->>'price'='123'
        and b.vehicle_info='Toyota Supra') then raise exception 'Merged booking history lost'; end if;
  if not exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id in (a,c) and payload->>'deleted'='true') then
    raise exception 'Resolver did not merge matches'; end if;
end;
$test$;
rollback;
