-- Contact aliases and editable calendar blocks for the testing workspace.
create table if not exists public.testing_client_contacts (
  kind text not null check (kind in ('email','phone')),
  value text not null,
  client_id text not null,
  primary key (kind, value)
);
alter table public.testing_client_contacts enable row level security;
revoke all on public.testing_client_contacts from anon, authenticated;
grant all on public.testing_client_contacts to service_role;

create or replace function public.testing_phone_key(p text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when trim(coalesce(p,'')) ~ '^(\+|00)' and length(n) between 11 and 15 then right(n,10)
    when length(n)=12 and left(n,2)='30' then substr(n,3) else n end
  from (select regexp_replace(coalesce(p,''),'[^0-9]','','g') n) x;
$$;

create or replace function public.testing_workspace_register_contacts(p_id text, p jsonb) returns void
language plpgsql set search_path = public, pg_temp as $$
declare val text;
begin
  for val in select lower(trim(x)) from (
    select p->>'email' x union all
    select jsonb_array_elements_text(coalesce(p->'emails','[]'::jsonb))
  ) q loop
    if coalesce(val,'') <> '' then
      insert into public.testing_client_contacts(kind,value,client_id) values('email',val,p_id) on conflict do nothing;
    end if;
  end loop;
  for val in select public.testing_phone_key(x) from (
    select p->>'phone' x union all
    select jsonb_array_elements_text(coalesce(p->'phones','[]'::jsonb))
  ) q loop
    if coalesce(val,'') <> '' then
      insert into public.testing_client_contacts(kind,value,client_id) values('phone',val,p_id) on conflict do nothing;
    end if;
  end loop;
end;
$$;

create or replace function public.testing_workspace_resolve_client(p jsonb, p_new_id text default null) returns text
language plpgsql set search_path = public, pg_temp as $$
declare cid text; e text := lower(trim(coalesce(p->>'email','')));
  ph text := public.testing_phone_key(p->>'phone'); c public.customer%rowtype;
  meta jsonb; vehicles jsonb; val_vehicle text; incoming jsonb := coalesce(p->'vehicles','[]'::jsonb);
begin
  perform pg_advisory_xact_lock(731849205);
  if jsonb_array_length(incoming)=0 and coalesce(trim(p->>'vehicle'),'') <> '' then
    incoming := jsonb_build_array(jsonb_build_object('id',gen_random_uuid()::text,'name',p->>'vehicle',
      'color','','plate','','notes',''));
  end if;
  if e <> '' then
    select id::text into cid from public.customer where lower(trim(email))=e order by id::text limit 1;
    if cid is null then select client_id into cid from public.testing_client_contacts where kind='email' and value=e; end if;
  end if;
  if cid is null and ph <> '' then
    select id::text into cid from public.customer where public.testing_phone_key(phone)=ph order by id::text limit 1;
    if cid is null then select client_id into cid from public.testing_client_contacts where kind='phone' and value=ph; end if;
  end if;
  if cid is null then
    cid := coalesce(p_new_id,gen_random_uuid()::text);
    select * into c from jsonb_populate_record(null::public.customer, jsonb_build_object(
      'id',cid,'full_name',p->>'name','email',p->>'email','phone',p->>'phone'));
    insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
    insert into public.testing_workspace_meta(kind,entity_id,payload)
      values('client',cid,jsonb_build_object('vehicle',coalesce(p->>'vehicle',''),'vehicles',incoming))
      on conflict (kind,entity_id) do nothing;
  elsif jsonb_array_length(incoming)>0 then
    select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=cid;
    if meta is null then
      select vehicle_info into val_vehicle from public.booking where customer_id::text=cid and vehicle_info is not null order by preferred_at desc limit 1;
      meta := jsonb_build_object('vehicle',coalesce(val_vehicle,p->>'vehicle',''),'vehicles',
        case when val_vehicle is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object(
          'id','legacy-' || cid,'name',val_vehicle,'color','','plate','','notes','')) end);
    end if;
    vehicles := coalesce(meta->'vehicles','[]'::jsonb);
    if not exists (select 1 from jsonb_array_elements(vehicles) v where lower(trim(v->>'name'))=lower(trim(coalesce(p->>'vehicle','')))) then
      vehicles := vehicles || incoming;
    end if;
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,jsonb_set(meta,'{vehicles}',vehicles))
      on conflict (kind,entity_id) do update set payload=excluded.payload,updated_at=now();
  end if;
  perform public.testing_workspace_register_contacts(cid,p);
  return cid;
end;
$$;

create or replace function public.testing_workspace_apply(p_changes jsonb)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  change jsonb; v jsonb; v_kind text; v_op text; eid text;
  c public.customer%rowtype; b public.booking%rowtype;
  s public.service%rowtype; a public.addon%rowtype;
  link public.booking_service%rowtype; alink public.booking_addon%rowtype;
  extra jsonb; old_at timestamptz; client_map jsonb := '{}'::jsonb; resolved text;
begin
  if jsonb_typeof(p_changes) <> 'array' then raise exception 'Invalid changes'; end if;
  for change in select * from jsonb_array_elements(p_changes) loop
    v_kind := change->>'kind'; v_op := change->>'op'; eid := change->>'id'; v := change->'value';
    if v_kind not in ('client','booking','catalog','employee') or v_op not in ('create','update','delete') or eid is null then
      raise exception 'Invalid change';
    end if;
    if v_kind = 'client' then
      if v_op = 'create' then
        resolved := public.testing_workspace_resolve_client(v, eid);
        client_map := client_map || jsonb_build_object(eid, resolved);
        if resolved <> eid then continue; end if;
      end if;
      if v_op = 'delete' then raise exception 'Client deletion is not supported'; end if;
      select * into c from jsonb_populate_record(null::public.customer, jsonb_build_object(
        'id', eid, 'full_name', v->>'name', 'email', v->>'email', 'phone', v->>'phone'));
      insert into public.customer(id, full_name, email, phone) values(c.id,c.full_name,c.email,c.phone)
      on conflict (id) do update set full_name=excluded.full_name, email=excluded.email, phone=excluded.phone;
      perform public.testing_workspace_register_contacts(eid, v);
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
      if client_map ? (v->>'clientId') then
        v := jsonb_set(v, '{clientId}', client_map->(v->>'clientId'));
      end if;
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
          if coalesce(v->>'allowOverlap','false') = 'true' then
            perform pg_advisory_xact_lock(731849205);
            if exists (select 1 from public.admin_block block
              where block.start_at < b.preferred_at + make_interval(mins => (v->>'durationMinutes')::integer)
                and block.start_at + make_interval(mins => block.minutes::integer) > b.preferred_at) then
              raise exception 'Appointment overlaps a studio block';
            end if;
          else
            perform public.testing_workspace_assert_slot(b.preferred_at, (v->>'durationMinutes')::integer,
              (v->>'capacity')::integer, eid);
          end if;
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

create or replace function public.testing_workspace_public_book(p_customer jsonb, p_booking jsonb)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare cid text; bid text := coalesce(p_booking->>'requestId',gen_random_uuid()::text);
begin
  perform pg_advisory_xact_lock(731849205);
  if exists (select 1 from public.booking where id::text=bid) then
    return jsonb_build_object('id',bid,'created',false);
  end if;
  cid := public.testing_workspace_resolve_client(p_customer);
  perform public.testing_workspace_apply(jsonb_build_array(jsonb_build_object('kind','booking','op','create','id',bid,
    'value',p_booking || jsonb_build_object('clientId',cid))));
  return jsonb_build_object('id',bid,'created',true);
end;
$$;

revoke all on function public.testing_phone_key(text) from public, anon, authenticated;
revoke all on function public.testing_workspace_register_contacts(text,jsonb) from public, anon, authenticated;
revoke all on function public.testing_workspace_resolve_client(jsonb,text) from public, anon, authenticated;
revoke all on function public.testing_workspace_apply(jsonb) from public, anon, authenticated;
revoke all on function public.testing_workspace_public_book(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.testing_phone_key(text), public.testing_workspace_register_contacts(text,jsonb),
  public.testing_workspace_resolve_client(jsonb,text), public.testing_workspace_apply(jsonb),
  public.testing_workspace_public_book(jsonb,jsonb) to service_role;
