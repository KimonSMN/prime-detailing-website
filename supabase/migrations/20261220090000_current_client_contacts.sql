-- Match current contact details only. Old contact aliases can belong to a different person.
create or replace function public.testing_matching_client_ids(p jsonb, p_exclude text default null)
returns text[] language sql stable set search_path=public,pg_temp as $$
  with input as (
    select lower(trim(coalesce(p->>'email',''))) e, public.testing_phone_key(p->>'phone') ph
  ), usable as (
    select case when exists(select 1 from public.testing_ignored_contacts i where i.kind='email' and i.value=input.e)
      then '' else e end e,
      case when exists(select 1 from public.testing_ignored_contacts i where i.kind='phone' and i.value=input.ph)
      then '' else ph end ph from input
  ), names as (
    select lower(regexp_replace(trim(x),'\s+',' ','g')) value from (select p->>'name' x union all
      select jsonb_array_elements_text(coalesce(p->'nameAliases','[]'))) q where coalesce(trim(x),'')<>''
  )
  select coalesce(array_agg(c.id::text order by c.id::text),'{}'::text[])
  from public.customer c cross join usable u
  left join public.testing_workspace_meta m on m.kind='client' and m.entity_id=c.id::text
  where c.id::text is distinct from p_exclude and coalesce(m.payload->>'deleted','false')<>'true'
    and ((u.e<>'' and lower(trim(c.email))=u.e) or (u.ph<>'' and public.testing_phone_key(c.phone)=u.ph)
      or (u.e='' and u.ph='' and (lower(regexp_replace(trim(c.full_name),'\s+',' ','g')) in (select value from names)
        or exists(select 1 from jsonb_array_elements_text(coalesce(m.payload->'nameAliases','[]')) a
          where lower(regexp_replace(trim(a),'\s+',' ','g')) in (select value from names)))));
$$;

-- The resolver must follow the same rules as the matching query.
create or replace function public.testing_workspace_resolve_client_base(p jsonb, p_new_id text default null) returns text
language plpgsql set search_path = public, pg_temp as $$
declare cid text; e text := lower(trim(coalesce(p->>'email','')));
  ph text := public.testing_phone_key(p->>'phone'); c public.customer%rowtype;
  meta jsonb; vehicles jsonb; val_vehicle text; raw_e text := lower(trim(coalesce(p->>'email',''))); raw_ph text := coalesce(p->>'phone',''); incoming jsonb := coalesce(p->'vehicles','[]'::jsonb);
begin
  perform pg_advisory_xact_lock(731849205);
  if exists(select 1 from public.testing_ignored_contacts where kind='email' and value=e) then e:=''; end if;
  if exists(select 1 from public.testing_ignored_contacts where kind='phone' and value=ph) then ph:=''; end if;
  p := p || jsonb_build_object('email',nullif(e,''),'phone',nullif(ph,''),
    'emails',case when e='' then '[]'::jsonb else coalesce(p->'emails','[]'::jsonb) end,
    'phones',case when ph='' then '[]'::jsonb else coalesce(p->'phones','[]'::jsonb) end);
  if jsonb_array_length(incoming)=0 and coalesce(trim(p->>'vehicle'),'') <> '' then
    incoming := jsonb_build_array(jsonb_build_object('id',gen_random_uuid()::text,'name',p->>'vehicle',
      'color','','plate','','notes',''));
  end if;
  if e <> '' then
    select id::text into cid from public.customer where lower(trim(email))=e order by id::text limit 1;
  end if;
  if cid is null and ph <> '' then
    select id::text into cid from public.customer where public.testing_phone_key(phone)=ph order by id::text limit 1;
  end if;
  if cid is not null and ph<>'' and exists(
    select 1 from public.customer other where other.id::text<>cid and public.testing_phone_key(other.phone)=ph
    union all select 1 from public.testing_client_contacts where kind='phone' and value=ph and client_id<>cid
  ) then raise exception 'Conflicting client contacts'; end if;
  if cid is null and e='' and ph='' then
    cid:=public.testing_find_client_by_name(p->>'name');
  end if;
  if cid is null then
    cid := coalesce(p_new_id,gen_random_uuid()::text);
    select * into c from jsonb_populate_record(null::public.customer, jsonb_build_object(
      'id',cid,'full_name',p->>'name','email',nullif(e,''),'phone',nullif(ph,'')));
    insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
    insert into public.testing_workspace_meta(kind,entity_id,payload)
      values('client',cid,jsonb_build_object('vehicle',coalesce(p->>'vehicle',''),'vehicles',incoming,
        'fallbackEmail',case when e='' then raw_e else '' end,'fallbackPhone',case when ph='' then raw_ph else '' end))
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
  -- Retain alternate spellings and fill missing contact fields on the matched profile.
  update public.customer set email=coalesce(nullif(email,''),nullif(e,'')),
    phone=coalesce(nullif(phone,''),nullif(ph,'')) where id::text=cid;
  select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=cid;
  meta:=coalesce(meta,'{}'::jsonb);
  if coalesce(trim(p->>'name'),'')<>'' then
    meta:=meta || jsonb_build_object('nameAliases',(
      select coalesce(jsonb_agg(distinct a),'[]'::jsonb) from (
        select jsonb_array_elements_text(coalesce(meta->'nameAliases','[]'::jsonb)) a
        union all select trim(p->>'name')
      ) names));
    insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',cid,meta)
      on conflict(kind,entity_id) do update set payload=excluded.payload,updated_at=now();
  end if;
  perform public.testing_workspace_register_contacts(cid,p);
  return cid;
end;
$$;

-- Replace obsolete contact registrations when an administrator edits a profile.
alter function public.testing_workspace_apply_matching(jsonb) rename to testing_workspace_apply_matching_before_current_contacts;
create function public.testing_workspace_apply_matching(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; cleaned jsonb:='[]'; edits jsonb:='[]'; item jsonb;
  cid text; old_e text; old_ph text; e text; ph text; change_e boolean; change_ph boolean;
begin
  perform pg_advisory_xact_lock(731849205);
  for ch in select * from jsonb_array_elements(p_changes) loop
    v:=ch->'value'; cid:=ch->>'id';
    if ch->>'kind'='booking' and ch->>'op'='update' and exists(
      select 1 from public.booking b where b.id::text=cid and b.customer_id::text is distinct from nullif(v->>'clientId','')
    ) then
      if exists(select 1 from public.testing_vehicle_coatings where source_booking_id::text=cid)
        or exists(select 1 from public.testing_coating_annual_visits where booking_id::text=cid) then
        raise exception 'Bookings with linked coating records cannot be reassigned';
      end if;
      if not exists(select 1 from public.customer where id::text=v->>'clientId')
        or not exists(select 1 from jsonb_array_elements(public.testing_client_vehicles(v->>'clientId')) x
          where x->>'id'=v->>'vehicleId' and x->>'name'=v->>'vehicleName') then
        raise exception 'Choose a vehicle belonging to the new client';
      end if;
    end if;
    if ch->>'kind'='client' and ch->>'op'='update' and v->>'contactEdited'='true' then
      select lower(trim(coalesce(email,''))),public.testing_phone_key(phone) into old_e,old_ph
        from public.customer where id::text=cid;
      if not found then raise exception 'Client not found'; end if;
      e:=lower(trim(coalesce(v->>'email',''))); ph:=public.testing_phone_key(v->>'phone');
      change_e:=e is distinct from old_e; change_ph:=ph is distinct from old_ph;
      if change_e then v:=v || jsonb_build_object('emails',case when e='' then '[]'::jsonb else jsonb_build_array(e) end); end if;
      if change_ph then v:=v || jsonb_build_object('phones',case when ph='' then '[]'::jsonb else jsonb_build_array(ph) end); end if;
      edits:=edits || jsonb_build_array(jsonb_build_object('id',cid,'email',e,'phone',ph,'changeEmail',change_e,'changePhone',change_ph));
      ch:=ch || jsonb_build_object('value',v);
    end if;
    cleaned:=cleaned || jsonb_build_array(ch);
  end loop;
  perform public.testing_workspace_apply_matching_before_current_contacts(cleaned);
  for item in select * from jsonb_array_elements(edits) loop
    cid:=item->>'id'; e:=item->>'email'; ph:=item->>'phone';
    if (item->>'changeEmail')::boolean then
      delete from public.testing_client_contacts where client_id=cid and kind='email' and value<>e;
      update public.testing_workspace_meta set payload=payload || jsonb_build_object('emails',
        case when e='' then '[]'::jsonb else jsonb_build_array(e) end),updated_at=now()
        where kind='client' and entity_id=cid;
    end if;
    if (item->>'changePhone')::boolean then
      delete from public.testing_client_contacts where client_id=cid and kind='phone' and value<>ph;
      update public.testing_workspace_meta set payload=payload || jsonb_build_object('phones',
        case when ph='' then '[]'::jsonb else jsonb_build_array(ph) end),updated_at=now()
        where kind='client' and entity_id=cid;
    end if;
    perform public.testing_workspace_register_contacts(cid,jsonb_build_object('email',e,'phone',ph));
  end loop;
end;
$$;
revoke all on function public.testing_matching_client_ids(jsonb,text),
  public.testing_workspace_resolve_client_base(jsonb,text),
  public.testing_workspace_apply_matching(jsonb),
  public.testing_workspace_apply_matching_before_current_contacts(jsonb) from public,anon,authenticated;
grant execute on function public.testing_matching_client_ids(jsonb,text),
  public.testing_workspace_resolve_client_base(jsonb,text),
  public.testing_workspace_apply_matching(jsonb),
  public.testing_workspace_apply_matching_before_current_contacts(jsonb) to service_role;
