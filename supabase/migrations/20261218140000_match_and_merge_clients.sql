-- Match only on exact normalized names or usable contact details. All merges
-- retain the booking ledger and vehicle references.
create or replace function public.testing_matching_client_ids(p jsonb, p_exclude text default null)
returns text[] language sql stable set search_path=public,pg_temp as $$
  with emails as (
    select lower(trim(x)) value from (select p->>'email' x union all
      select jsonb_array_elements_text(coalesce(p->'emails','[]'))) q where coalesce(trim(x),'')<>''
  ), phones as (
    select public.testing_phone_key(x) value from (select p->>'phone' x union all
      select jsonb_array_elements_text(coalesce(p->'phones','[]'))) q where coalesce(trim(x),'')<>''
  ), names as (
    select lower(regexp_replace(trim(x),'\s+',' ','g')) value from (select p->>'name' x union all
      select jsonb_array_elements_text(coalesce(p->'nameAliases','[]'))) q where coalesce(trim(x),'')<>''
  ), usable_emails as (
    select value from emails where not exists(select 1 from public.testing_ignored_contacts i where i.kind='email' and i.value=emails.value)
  ), usable_phones as (
    select value from phones where value<>'' and not exists(select 1 from public.testing_ignored_contacts i where i.kind='phone' and i.value=phones.value)
  )
  select coalesce(array_agg(c.id::text order by c.id::text),'{}'::text[])
  from public.customer c
  left join public.testing_workspace_meta m on m.kind='client' and m.entity_id=c.id::text
  where c.id::text is distinct from p_exclude and coalesce(m.payload->>'deleted','false')<>'true'
    and (lower(trim(c.email)) in (select value from usable_emails)
      or public.testing_phone_key(c.phone) in (select value from usable_phones)
      or exists(select 1 from public.testing_client_contacts t where t.client_id=c.id::text
        and ((t.kind='email' and t.value in (select value from usable_emails))
          or (t.kind='phone' and t.value in (select value from usable_phones))))
      or lower(regexp_replace(trim(c.full_name),'\s+',' ','g')) in (select value from names)
      or exists(select 1 from jsonb_array_elements_text(coalesce(m.payload->'nameAliases','[]')) a
        where lower(regexp_replace(trim(a),'\s+',' ','g')) in (select value from names)));
$$;

create or replace function public.testing_merge_matching_clients(p_target text, p_sources text[])
returns void language plpgsql set search_path=public,pg_temp as $$
declare src text; v jsonb; existing jsonb; hit jsonb; meta jsonb; source_meta jsonb;
  source_name text; aliases jsonb; row_booking record; bm jsonb; new_id text; old_id text; merged_notes text;
begin
  perform pg_advisory_xact_lock(731849205);
  if not exists(select 1 from public.customer where id::text=p_target)
    or exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=p_target and payload->>'deleted'='true')
    or p_target=any(p_sources) then raise exception 'Invalid client merge'; end if;
  foreach src in array coalesce(p_sources,'{}') loop
    select full_name into source_name from public.customer where id::text=src;
    if not found or exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=src and payload->>'deleted'='true')
      then raise exception 'Invalid client merge'; end if;
    select payload into source_meta from public.testing_workspace_meta where kind='client' and entity_id=src;
    for v in select * from jsonb_array_elements(public.testing_client_vehicles(src)) loop
      old_id := v->>'id';
      existing := public.testing_client_vehicles(p_target);
      select x into hit from jsonb_array_elements(existing) x
        where lower(trim(x->>'name'))=lower(trim(v->>'name'))
          and upper(trim(coalesce(x->>'plate','')))=upper(trim(coalesce(v->>'plate',''))) limit 1;
      if hit is not null then
        new_id := hit->>'id';
        merged_notes := concat_ws(E'\n',nullif(hit->>'notes',''),nullif(v->>'notes',''));
        if length(merged_notes)>5000 then raise exception 'Combined vehicle details are too long'; end if;
        hit := hit || jsonb_build_object('notes',coalesce(merged_notes,''),'color',coalesce(nullif(hit->>'color',''),v->>'color',''));
        select jsonb_agg(case when x->>'id'=new_id then hit else x end order by ord) into existing
          from jsonb_array_elements(existing) with ordinality as q(x,ord);
        select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=p_target;
        insert into public.testing_workspace_meta(kind,entity_id,payload)
          values('client',p_target,coalesce(meta,'{}') || jsonb_build_object('vehicles',existing,'vehicle',existing->0->>'name'))
          on conflict(kind,entity_id) do update set payload=excluded.payload,updated_at=now();
      elsif exists(select 1 from jsonb_array_elements(existing) x where x->>'id'=v->>'id') then
        new_id := gen_random_uuid()::text;
        v := v || jsonb_build_object('id',new_id);
        perform public.testing_client_add_vehicles(p_target,jsonb_build_array(v));
      else
        new_id := v->>'id';
        perform public.testing_client_add_vehicles(p_target,jsonb_build_array(v));
      end if;
      for row_booking in select b.id::text id,b.vehicle_info,m.payload from public.booking b
        left join public.testing_workspace_meta m on m.kind='booking' and m.entity_id=b.id::text
        where b.customer_id::text=src loop
        bm := coalesce(row_booking.payload,'{}');
        if bm->>'vehicleId'=old_id or (coalesce(bm->>'vehicleId','')='' and lower(trim(row_booking.vehicle_info))=lower(trim(v->>'name'))) then
          insert into public.testing_workspace_meta(kind,entity_id,payload)
            values('booking',row_booking.id,bm || jsonb_build_object('vehicleId',new_id))
            on conflict(kind,entity_id) do update set payload=excluded.payload,updated_at=now();
        end if;
      end loop;
    end loop;
    perform public.testing_review_client('merge',src,p_target);
    select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=p_target;
    select coalesce(jsonb_agg(distinct a),'[]') into aliases from (
      select jsonb_array_elements_text(coalesce(meta->'nameAliases','[]')) a
      union all select jsonb_array_elements_text(coalesce(source_meta->'nameAliases','[]'))
      union all select source_name
    ) q where a is not null and a<>'';
    update public.testing_workspace_meta set payload=coalesce(meta,'{}') || jsonb_build_object('nameAliases',aliases),updated_at=now()
      where kind='client' and entity_id=p_target;
  end loop;
end;
$$;

-- The existing resolver still handles creation and contact registration.
alter function public.testing_workspace_resolve_client(jsonb,text) rename to testing_workspace_resolve_client_base;
create function public.testing_workspace_resolve_client(p jsonb, p_new_id text default null) returns text
language plpgsql set search_path=public,pg_temp as $$
declare hits text[]; target text;
begin
  perform pg_advisory_xact_lock(731849205);
  hits := public.testing_matching_client_ids(p);
  if cardinality(hits)>1 then
    -- Prefer the record matching the supplied email, then phone.
    select c.id::text into target from public.customer c where c.id::text=any(hits)
      order by (lower(trim(c.email))=lower(trim(p->>'email'))) desc nulls last,
        (public.testing_phone_key(c.phone)=public.testing_phone_key(p->>'phone')) desc nulls last,c.id::text limit 1;
    perform public.testing_merge_matching_clients(target,array(select unnest(hits) except select target));
  end if;
  return public.testing_workspace_resolve_client_base(p,p_new_id);
end;
$$;

-- Editing an existing profile also reconciles matching records before saving.
create or replace function public.testing_workspace_apply_matching(p_changes jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; meta jsonb; hits text[]; result jsonb := '[]';
begin
  perform pg_advisory_xact_lock(731849205);
  for ch in select * from jsonb_array_elements(p_changes) loop
    if ch->>'kind'='client' and ch->>'op'='update' then
      v := ch->'value';
      hits := public.testing_matching_client_ids(v,ch->>'id');
      if cardinality(hits)>0 then
        perform public.testing_workspace_register_contacts(ch->>'id',(
          select jsonb_build_object('email',email,'phone',phone) from public.customer where id::text=ch->>'id'));
        perform public.testing_merge_matching_clients(ch->>'id',hits);
        if jsonb_typeof(v->'vehicles')='array' then
          perform public.testing_client_add_vehicles(ch->>'id',v->'vehicles');
        end if;
        select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=ch->>'id';
        v := v || jsonb_build_object('vehicles',coalesce(meta->'vehicles','[]'),
          'vehicle',coalesce(meta->>'vehicle',v->>'vehicle'),
          'nameAliases',coalesce(meta->'nameAliases','[]') || coalesce(v->'nameAliases','[]'));
        ch := ch || jsonb_build_object('value',v);
      end if;
    end if;
    result := result || jsonb_build_array(ch);
  end loop;
  perform public.testing_workspace_apply_with_unlinked(result);
end;
$$;
revoke all on function public.testing_matching_client_ids(jsonb,text), public.testing_merge_matching_clients(text,text[]),
  public.testing_workspace_resolve_client(jsonb,text),public.testing_workspace_resolve_client_base(jsonb,text),
  public.testing_workspace_apply_matching(jsonb) from public,anon,authenticated;
grant execute on function public.testing_matching_client_ids(jsonb,text), public.testing_merge_matching_clients(text,text[]),
  public.testing_workspace_resolve_client(jsonb,text),public.testing_workspace_resolve_client_base(jsonb,text),
  public.testing_workspace_apply_matching(jsonb) to service_role;

create or replace function public.testing_log_completed_booking(p_client jsonb, p_booking jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare hits text[]; cid text; cid_vehicle_id text; e text := nullif(lower(trim(p_client->>'email')),'');
  ph text := nullif(public.testing_phone_key(p_client->>'phone'),''); v jsonb;
begin
  perform pg_advisory_xact_lock(731849205);
  if exists(select 1 from public.booking where id::text=p_booking->>'id') then return; end if;
  if coalesce(trim(p_client->>'name'),'')='' or coalesce(trim(p_client->>'vehicle'),'')='' or p_booking->>'status'<>'Completed' then
    raise exception 'Invalid completed booking'; end if;
  cid := public.testing_workspace_resolve_client(p_client || jsonb_build_object('email',e,'phone',ph),p_client->>'id');
  update public.customer set email=coalesce(nullif(email,''),e),phone=coalesce(nullif(phone,''),ph) where id::text=cid;
  v := jsonb_build_object('id',p_client->>'vehicleId','name',p_client->>'vehicle','color','','plate','','notes','');
  perform public.testing_client_add_vehicles(cid,jsonb_build_array(v));
  select x->>'id' into cid_vehicle_id from jsonb_array_elements(public.testing_client_vehicles(cid)) x
    where lower(trim(x->>'name'))=lower(trim(p_client->>'vehicle')) limit 1;
  perform public.testing_workspace_apply(jsonb_build_array(jsonb_build_object('kind','booking','op','create',
    'id',p_booking->>'id','value',p_booking || jsonb_build_object('clientId',cid,'vehicleId',coalesce(cid_vehicle_id,v->>'id')))));
end;
$$;
revoke all on function public.testing_log_completed_booking(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.testing_log_completed_booking(jsonb,jsonb) to service_role;
