-- Run with the selected-details migration. All fixture changes are rolled back.
begin;
do $test$
declare a text:=gen_random_uuid()::text; s text:=gen_random_uuid()::text; other_id text:=gen_random_uuid()::text;
  va text:=gen_random_uuid()::text; vs text:=gen_random_uuid()::text; bid text:=gen_random_uuid()::text;
  coating_id uuid:=gen_random_uuid(); e text:=a||'@example.invalid'; ph text:='697'||lpad(floor(random()*10000000)::int::text,7,'0');
  found_id text; c public.customer%rowtype; b public.booking%rowtype;
begin
  insert into public.customer(id,full_name,email,phone)
    select id,full_name,email,phone from jsonb_populate_record(null::public.customer,
      jsonb_build_object('id',a,'full_name','Merge primary '||a,'email',e,'phone',null));
  insert into public.customer(id,full_name,email,phone)
    select id,full_name,email,phone from jsonb_populate_record(null::public.customer,
      jsonb_build_object('id',s,'full_name','Merge alternate '||s,'email',null,'phone',ph));
  insert into public.customer(id,full_name,email,phone)
    select id,full_name,email,phone from jsonb_populate_record(null::public.customer,
      jsonb_build_object('id',other_id,'full_name','Other '||other_id,'email',other_id||'@example.invalid','phone',null));
  insert into public.testing_workspace_meta(kind,entity_id,payload) values
    ('client',a,jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',va,'name','Volvo','plate','','color','','notes','')))),
    ('client',s,jsonb_build_object('vehicles',jsonb_build_array(jsonb_build_object('id',vs,'name','Toyota','plate','','color','','notes','')))),
    ('client',other_id,'{}');
  select * into b from jsonb_populate_record(null::public.booking,jsonb_build_object(
    'id',bid,'customer_id',s,'preferred_at','2025-06-15T10:00:00Z','status','completed','vehicle_info','Toyota','notes',''));
  insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
    values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes);
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('booking',bid,jsonb_build_object('vehicleId',vs));
  perform public.testing_change_vehicle_coating(jsonb_build_object('action','create','id',coating_id,
    'clientId',s,'vehicleId',vs,'coatingType','Wheels','appliedOn','2025-01-15','notes','','longevityMinMonths',36));
  begin
    perform public.testing_merge_clients_selected(a,array[s],'Chosen',other_id||'@example.invalid',ph);
    raise exception 'Expected contact conflict';
  exception when others then
    if sqlerrm<>'Contact belongs to another client' then raise; end if;
  end;
  perform public.testing_merge_clients_selected(a,array[s],'Chosen '||a,e,ph);
  if not exists(select 1 from public.customer where id::text=a and full_name='Chosen '||a and email=e and phone=ph)
    then raise exception 'Chosen details missing'; end if;
  if not exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=s and payload->>'mergedInto'=a and payload->>'deleted'='true') then raise exception 'Source not removed'; end if;
  if jsonb_array_length(public.testing_client_vehicles(a))<>2 then raise exception 'Vehicles lost'; end if;
  if not exists(select 1 from public.booking where id::text=bid and customer_id::text=a) then raise exception 'Booking lost'; end if;
  if not exists(select 1 from public.testing_vehicle_coatings where id=coating_id and client_id::text=a and vehicle_id=vs)
    then raise exception 'Coating lost'; end if;
  found_id:=public.testing_workspace_resolve_client(jsonb_build_object('name','Other '||other_id,'email',e,'vehicle','Mazda'));
  if found_id<>a then raise exception 'Email did not take precedence over name'; end if;
  found_id:=public.testing_workspace_resolve_client(jsonb_build_object('name','Misspelling','phone',ph,'vehicle','Ford'));
  if found_id<>a then raise exception 'Phone did not match'; end if;
  if jsonb_array_length(public.testing_client_vehicles(a))<>4 then raise exception 'New vehicles not retained'; end if;
end;
$test$;
rollback;
