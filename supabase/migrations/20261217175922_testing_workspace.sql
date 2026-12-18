-- Supplemental data for the testing workspace. Existing booking tables remain the source of truth.
create table if not exists public.testing_workspace_meta (
  kind text not null check (kind in ('client', 'booking', 'catalog', 'employee')),
  entity_id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (kind, entity_id)
);
alter table public.testing_workspace_meta enable row level security;
revoke all on public.testing_workspace_meta from anon, authenticated;
grant all on public.testing_workspace_meta to service_role;

-- Isolated catalog entries keep the redesign out of the legacy public catalog.
-- Their booking links still use the existing service and add-on tables.
do $$
declare item record; new_id uuid; service_ids jsonb := '{}'::jsonb; compatible_ids jsonb; sort_index integer := 0;
begin
  if exists (select 1 from public.testing_workspace_meta where kind='catalog' and payload->>'testingManaged'='true') then return; end if;
  for item in select * from (values
    ('Exterior Maintenance Wash', 'A maintenance wash for regularly cared-for vehicles.', 30, 120, '~2 hours'),
    ('Complete Maintenance Detail', 'Exterior care with a quick interior refresh.', 50, 180, '~3 hours'),
    ('Interior Deep Cleaning', 'Deep cleaning for upholstery, leather and surfaces.', 100, 240, '~4 hours'),
    ('Full Interior & Exterior Detail', 'A complete interior and exterior reset.', 120, 300, '~5 hours'),
    ('Premium Full Detail', 'Our most comprehensive detailing service.', 250, 420, '~7 hours'),
    ('Gloss Enhancement', 'Single-stage finishing polish and spray sealant.', 300, 960, '1–2 working days'),
    ('Paint Enhancement', 'Two-stage correction and ceramic sealant.', 600, 1440, '2–3 working days'),
    ('Paint Correction And Ceramic Coating', 'Multi-stage correction and paint ceramic coating.', 1500, 2880, '4–6 working days')
  ) as x(name,description,price,minutes,duration) loop
    new_id := gen_random_uuid();
    sort_index := sort_index + 1;
    insert into public.service(id,name,base_price,duration_min,active)
      values(new_id, '[Testing] ' || item.name, item.price, item.minutes, false);
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('catalog',new_id::text,
      jsonb_build_object('testingManaged',true,'type','service','name',item.name,'description',item.description,
        'price',item.price,'duration',item.duration,'durationMinutes',item.minutes,'sortOrder',sort_index,'enabled',true,'compatible','[]'::jsonb));
    service_ids := service_ids || jsonb_build_object(item.name,new_id::text);
  end loop;
  for item in select * from (values
    ('Spray Sealant','Quick gloss and hydrophobic protection. Lasts 3 months.',30,60,'spraySealant',false,
      array['Exterior Maintenance Wash','Complete Maintenance Detail','Interior Deep Cleaning','Full Interior & Exterior Detail','Premium Full Detail']),
    ('Exterior Trim Ceramic Coating','UV protection and color restoration. Lasts 3 years.',100,60,'trimCoating',false,
      array['Exterior Maintenance Wash','Complete Maintenance Detail','Interior Deep Cleaning','Full Interior & Exterior Detail','Premium Full Detail']),
    ('Window Ceramic Coating','Water repellency for clearer rain driving. 2-year option.',150,60,'windowCoating',false,
      array['Exterior Maintenance Wash','Complete Maintenance Detail','Interior Deep Cleaning','Full Interior & Exterior Detail','Premium Full Detail','Paint Enhancement','Paint Correction And Ceramic Coating']),
    ('Wheel Ceramic Coating','Protects wheel surfaces for 18 months.',150,120,'wheelCoating',false,
      array['Exterior Maintenance Wash','Complete Maintenance Detail','Interior Deep Cleaning','Full Interior & Exterior Detail','Premium Full Detail','Paint Enhancement','Paint Correction And Ceramic Coating']),
    ('Paint Ceramic Coating','2–5 year paint ceramic coating. Price upon quote.',0,120,'paintCoating',true,
      array['Paint Enhancement']),
    ('Headlight Restoration & Ceramic Coating','Remove oxidation and protect headlight lenses.',100,60,'headlightRestoration',false,
      array['Exterior Maintenance Wash','Complete Maintenance Detail','Interior Deep Cleaning','Full Interior & Exterior Detail','Premium Full Detail'])
  ) as x(name,description,price,minutes,slug,quote,services) loop
    new_id := gen_random_uuid();
    sort_index := sort_index + 1;
    select coalesce(jsonb_agg(service_ids->>n),'[]'::jsonb) into compatible_ids from unnest(item.services) n;
    insert into public.addon(id,slug,name,base_price,duration_min,active)
      values(new_id,'testing_' || item.slug,'[Testing] ' || item.name,item.price,item.minutes,false);
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('catalog',new_id::text,
      jsonb_build_object('testingManaged',true,'type','addon','name',item.name,'description',item.description,
        'price',item.price,'duration',item.minutes || ' minutes','durationMinutes',item.minutes,'sortOrder',sort_index,'enabled',true,
        'compatible',compatible_ids,'quote',item.quote));
  end loop;
end;
$$;

-- Serialize requests from the testing endpoints. Existing writers must use the same
-- lock to share this guarantee with the testing workspace.
create or replace function public.testing_workspace_assert_slot(
  p_at timestamptz, p_minutes integer, p_capacity integer, p_exclude text default null
) returns void language plpgsql set search_path = public, pg_temp as $$
declare
  occupied integer;
begin
  perform pg_advisory_xact_lock(731849205);
  if p_minutes < 1 or p_capacity < 1 or p_capacity > 2 then
    raise exception 'Invalid appointment duration or capacity';
  end if;
  select count(*) into occupied
  from public.booking b
  left join public.testing_workspace_meta m on m.kind='booking' and m.entity_id=b.id::text
  left join lateral (
    select max(a.total_minutes) as minutes from public.scheduled_booking_availability a
    where a.preferred_at=b.preferred_at and a.status=b.status::text
  ) legacy on true
  where b.status::text in ('pending','confirmed')
    and (p_exclude is null or b.id::text <> p_exclude)
    and b.preferred_at < p_at + make_interval(mins => p_minutes)
    and coalesce((m.payload->>'occupiedUntil')::timestamptz,
      b.preferred_at + make_interval(mins => greatest(coalesce(legacy.minutes, 1)::integer, 1))) > p_at;
  if occupied >= p_capacity then raise exception 'Appointment slot is no longer available'; end if;
  if exists (
    select 1 from public.admin_block b
    where b.start_at < p_at + make_interval(mins => p_minutes)
      and b.start_at + make_interval(mins => b.minutes::integer) > p_at
  ) then raise exception 'Appointment overlaps a studio block'; end if;
end;
$$;

create or replace function public.testing_workspace_apply(p_changes jsonb)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  change jsonb; v jsonb; v_kind text; v_op text; eid text;
  c public.customer%rowtype; b public.booking%rowtype;
  s public.service%rowtype; a public.addon%rowtype;
  link public.booking_service%rowtype; alink public.booking_addon%rowtype;
  extra jsonb; old_at timestamptz;
begin
  if jsonb_typeof(p_changes) <> 'array' then raise exception 'Invalid changes'; end if;
  for change in select * from jsonb_array_elements(p_changes) loop
    v_kind := change->>'kind'; v_op := change->>'op'; eid := change->>'id'; v := change->'value';
    if v_kind not in ('client','booking','catalog','employee') or v_op not in ('create','update','delete') or eid is null then
      raise exception 'Invalid change';
    end if;
    if v_kind = 'client' then
      if v_op = 'delete' then raise exception 'Client deletion is not supported'; end if;
      select * into c from jsonb_populate_record(null::public.customer, jsonb_build_object(
        'id', eid, 'full_name', v->>'name', 'email', v->>'email', 'phone', v->>'phone'));
      insert into public.customer(id, full_name, email, phone) values(c.id,c.full_name,c.email,c.phone)
      on conflict (id) do update set full_name=excluded.full_name, email=excluded.email, phone=excluded.phone;
    elsif v_kind = 'catalog' then
      if v_op = 'create' and (exists (select 1 from public.service where id::text=eid)
        or exists (select 1 from public.addon where id::text=eid)) then
        raise exception 'Invalid testing catalog ID';
      end if;
      if v_op <> 'create' and not exists (
        select 1 from public.testing_workspace_meta where kind='catalog' and entity_id=eid and payload->>'testingManaged'='true'
      ) then raise exception 'Invalid testing catalog item'; end if;
      if v_op = 'delete' and (
        exists (select 1 from public.booking_service where service_id::text=eid)
        or exists (select 1 from public.booking_addon where addon_id::text=eid)
      ) then raise exception 'Catalog item is used by bookings; disable it instead'; end if;
      v := v || jsonb_build_object('testingManaged',true);
      if v->>'type' = 'service' then
        select * into s from jsonb_populate_record(null::public.service, jsonb_build_object(
          'id', eid, 'name', '[Testing] ' || (v->>'name'), 'base_price', v->'price',
          'duration_min', v->'durationMinutes', 'active', false));
        if v_op = 'delete' then delete from public.service where id = s.id;
        else
          insert into public.service(id,name,base_price,duration_min,active)
          values(s.id,s.name,s.base_price,s.duration_min,s.active)
          on conflict (id) do update set name=excluded.name, base_price=excluded.base_price,
            duration_min=excluded.duration_min, active=excluded.active;
        end if;
      elsif v->>'type' = 'addon' then
        select * into a from jsonb_populate_record(null::public.addon, jsonb_build_object(
          'id', eid, 'name', '[Testing] ' || (v->>'name'), 'base_price', v->'price',
          'duration_min', v->'durationMinutes', 'active', false,
          'slug', 'workspace_' || replace(eid,'-','')));
        if v_op = 'delete' then delete from public.addon where id = a.id;
        else
          insert into public.addon(id,slug,name,base_price,duration_min,active)
          values(a.id,a.slug,a.name,a.base_price,a.duration_min,a.active)
          on conflict (id) do update set name=excluded.name, base_price=excluded.base_price,
            duration_min=excluded.duration_min, active=excluded.active;
        end if;
      else raise exception 'Invalid catalog type'; end if;
    elsif v_kind = 'booking' then
      select * into b from jsonb_populate_record(null::public.booking, jsonb_build_object(
        'id', eid, 'customer_id', v->>'clientId', 'preferred_at', v->>'preferredAt',
        'status', lower(v->>'status'), 'vehicle_info', v->>'vehicleName', 'notes', v->>'notes'));
      if v_op = 'delete' then
        delete from public.booking_service where booking_id=b.id;
        delete from public.booking_addon where booking_id=b.id;
        delete from public.booking where id=b.id;
      else
        select preferred_at into old_at from public.booking where id=b.id;
        if lower(v->>'status') in ('pending','confirmed') then
          perform public.testing_workspace_assert_slot(b.preferred_at, (v->>'durationMinutes')::integer,
            (v->>'capacity')::integer, eid);
        end if;
        insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
        values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes)
        on conflict (id) do update set customer_id=excluded.customer_id, preferred_at=excluded.preferred_at,
          status=excluded.status, vehicle_info=excluded.vehicle_info, notes=excluded.notes;
        if v_op in ('create','update') then
          delete from public.booking_service where booking_id=b.id;
          delete from public.booking_addon where booking_id=b.id;
          if nullif(v->>'serviceId','') is not null then
            select * into link from jsonb_populate_record(null::public.booking_service, jsonb_build_object(
              'booking_id', eid, 'service_id', v->>'serviceId', 'quantity', 1,
              'price_at_booking', v->'servicePrice'));
            insert into public.booking_service(booking_id,service_id,quantity,price_at_booking)
            values(link.booking_id,link.service_id,link.quantity,link.price_at_booking);
          end if;
          for extra in select * from jsonb_array_elements(coalesce(v->'linkedAddonDetails',v->'addonDetails','[]'::jsonb)) loop
            if nullif(extra->>'id','') is not null then
              select * into alink from jsonb_populate_record(null::public.booking_addon, jsonb_build_object(
                'booking_id',eid,'addon_id',extra->>'id','quantity',1,'price_at_booking',extra->'price'));
              insert into public.booking_addon(booking_id,addon_id,quantity,price_at_booking)
              values(alink.booking_id,alink.addon_id,alink.quantity,alink.price_at_booking);
            end if;
          end loop;
        end if;
      end if;
    elsif v_kind = 'employee' and eid <> 'Haris' then raise exception 'Invalid employee'; end if;

    if v_op = 'delete' then
      delete from public.testing_workspace_meta m where m.kind=v_kind and m.entity_id=eid;
    else
      insert into public.testing_workspace_meta(kind,entity_id,payload) values(v_kind,eid,v)
      on conflict (kind,entity_id) do update set payload=excluded.payload, updated_at=now();
    end if;
  end loop;
end;
$$;

-- Public requests are validated and priced by the server before calling this.
create or replace function public.testing_workspace_public_book(p_customer jsonb, p_booking jsonb)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  cid text; bid text := coalesce(p_booking->>'requestId', gen_random_uuid()::text); changes jsonb := '[]'::jsonb;
begin
  perform pg_advisory_xact_lock(731849205);
  if exists (select 1 from public.booking where id::text=bid) then
    return jsonb_build_object('id',bid,'created',false);
  end if;
  select id::text into cid from public.customer where lower(email)=lower(p_customer->>'email') limit 1;
  if cid is null then
    cid := gen_random_uuid()::text;
    changes := changes || jsonb_build_array(jsonb_build_object('kind','client','op','create','id',cid,'value',p_customer));
  else
    -- Keep the customer's other vehicles when a new one is booked.
    insert into public.testing_workspace_meta(kind,entity_id,payload)
    select 'client', cid, jsonb_build_object('vehicle', coalesce(c.vehicle_info, p_customer->>'vehicle'),
      'vehicles', case when c.vehicle_info is not null then jsonb_build_array(jsonb_build_object(
        'id', 'legacy-' || cid, 'name', c.vehicle_info, 'color', '', 'plate', '', 'notes', ''))
        else '[]'::jsonb end)
    from (select vehicle_info from public.booking where customer_id::text=cid and vehicle_info is not null order by preferred_at desc limit 1) c
    on conflict (kind,entity_id) do nothing;
    update public.testing_workspace_meta m set payload = jsonb_set(m.payload, '{vehicles}',
      coalesce(m.payload->'vehicles','[]'::jsonb) || (p_customer->'vehicles'), true), updated_at=now()
    where m.kind='client' and m.entity_id=cid and not exists (
      select 1 from jsonb_array_elements(coalesce(m.payload->'vehicles','[]'::jsonb)) v
      where lower(v->>'name')=lower(p_customer->>'vehicle'));
  end if;
  changes := changes || jsonb_build_array(jsonb_build_object('kind','booking','op','create','id',bid,
    'value', p_booking || jsonb_build_object('clientId',cid)));
  perform public.testing_workspace_apply(changes);
  return jsonb_build_object('id',bid,'created',true);
end;
$$;

-- Compare and swap attendance so simultaneous edits cannot overwrite each other.
create or replace function public.testing_workspace_save_employee(p_previous jsonb, p_next jsonb)
returns void language plpgsql set search_path = public, pg_temp as $$
declare current_value jsonb;
begin
  perform pg_advisory_xact_lock(731849206);
  select payload into current_value from public.testing_workspace_meta where kind='employee' and entity_id='Haris';
  current_value := coalesce(current_value, '{"attendance":[],"corrections":[],"notifications":true}'::jsonb);
  if current_value <> p_previous then raise exception 'Employee data changed; refresh and try again'; end if;
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('employee','Haris',p_next)
  on conflict (kind,entity_id) do update set payload=excluded.payload, updated_at=now();
end;
$$;
revoke all on function public.testing_workspace_save_employee(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.testing_workspace_save_employee(jsonb,jsonb) to service_role;

revoke all on function public.testing_workspace_assert_slot(timestamptz,integer,integer,text) from public, anon, authenticated;
revoke all on function public.testing_workspace_apply(jsonb) from public, anon, authenticated;
revoke all on function public.testing_workspace_public_book(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.testing_workspace_assert_slot(timestamptz,integer,integer,text) to service_role;
grant execute on function public.testing_workspace_apply(jsonb) to service_role;
grant execute on function public.testing_workspace_public_book(jsonb,jsonb) to service_role;
