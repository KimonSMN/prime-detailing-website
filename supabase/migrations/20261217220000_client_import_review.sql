-- Review queues and transactional client merges for the admin workspace.
create table if not exists public.testing_client_imports (
  id uuid primary key, client_id text, status text not null check (status in ('linked','pending','resolved')),
  payload jsonb, candidate_ids text[] not null default '{}', created_at timestamptz not null default now()
);
create table if not exists public.testing_client_review_dismissals (
  first_id text not null, second_id text not null, primary key(first_id,second_id)
);
alter table public.testing_client_imports enable row level security;
alter table public.testing_client_review_dismissals enable row level security;
revoke all on public.testing_client_imports, public.testing_client_review_dismissals from public, anon, authenticated;
grant all on public.testing_client_imports, public.testing_client_review_dismissals to service_role;

create or replace function public.testing_client_vehicles(p_id text) returns jsonb
language sql stable set search_path=public,pg_temp as $$
  select coalesce((select payload->'vehicles' from public.testing_workspace_meta where kind='client' and entity_id=p_id),
    (select jsonb_build_array(jsonb_build_object('id','legacy-'||p_id,'name',vehicle_info,'color','','plate','','notes',''))
      from public.booking where customer_id::text=p_id and coalesce(trim(vehicle_info),'')<>'' order by preferred_at desc limit 1), '[]'::jsonb);
$$;

create or replace function public.testing_client_add_vehicles(p_target text, p_vehicles jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare existing jsonb := public.testing_client_vehicles(p_target); v jsonb; meta jsonb;
begin
  for v in select * from jsonb_array_elements(coalesce(p_vehicles,'[]'::jsonb)) loop
    if not exists (select 1 from jsonb_array_elements(existing) x where x->>'id'=v->>'id'
      or (lower(trim(coalesce(x->>'name','')))=lower(trim(coalesce(v->>'name','')))
        and upper(trim(coalesce(x->>'plate','')))=upper(trim(coalesce(v->>'plate',''))))) then
      existing := existing || jsonb_build_array(v);
    end if;
  end loop;
  select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=p_target;
  meta := coalesce(meta,'{}'::jsonb) || jsonb_build_object('vehicles',existing,'vehicle',coalesce(existing->0->>'name',''));
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',p_target,meta)
    on conflict(kind,entity_id) do update set payload=excluded.payload,updated_at=now();
end;
$$;

create or replace function public.testing_review_client(p_action text, p_source text, p_target text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare src public.customer%rowtype; dst public.customer%rowtype; old_meta jsonb; imp public.testing_client_imports%rowtype;
  vehicles jsonb; v jsonb; target_uuid uuid;
begin
  perform pg_advisory_xact_lock(731849205);
  if p_source is null or p_target is null then raise exception 'Invalid client review'; end if;
  select * into dst from public.customer where id::text=p_target for update;
  if not found or exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=p_target and payload->>'deleted'='true') then
    raise exception 'Invalid target client'; end if;
  if p_action='resolve_import' then
    select * into imp from public.testing_client_imports where id::text=p_source and status='pending' for update;
    if not found or not (p_target=any(imp.candidate_ids)) then raise exception 'Invalid import review'; end if;
    if coalesce(imp.payload->>'vehicle','')<>'' or coalesce(imp.payload->>'plate','')<>'' then
      v := jsonb_build_object('id',p_source,'name',coalesce(imp.payload->>'vehicle',''),'plate',coalesce(imp.payload->>'plate',''),'color','','notes','');
      perform public.testing_client_add_vehicles(p_target,jsonb_build_array(v));
    end if;
    -- Conflicting contact details remain on the review record for manual correction.
    update public.testing_client_imports set status='resolved',client_id=p_target where id=imp.id;
    return;
  end if;
  if p_source=p_target then raise exception 'Invalid client review'; end if;
  select * into src from public.customer where id::text=p_source for update;
  if not found or exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=p_source and payload->>'deleted'='true') then
    raise exception 'Invalid source client'; end if;
  if p_action='dismiss' then
    insert into public.testing_client_review_dismissals values(least(p_source,p_target),greatest(p_source,p_target)) on conflict do nothing;
    return;
  end if;
  if p_action<>'merge' then raise exception 'Invalid client review'; end if;
  vehicles := public.testing_client_vehicles(p_source);
  select payload into old_meta from public.testing_workspace_meta where kind='client' and entity_id=p_source;
  perform public.testing_client_add_vehicles(p_target,vehicles);
  update public.booking set customer_id=dst.id where customer_id=src.id;
  update public.testing_client_contacts set client_id=p_target where client_id=p_source;
  update public.customer set full_name='Merged client',email=null,phone=null where id=src.id;
  perform public.testing_workspace_register_contacts(p_target,jsonb_build_object('email',src.email,'phone',src.phone));
  insert into public.testing_workspace_meta(kind,entity_id,payload) values('client',p_source,
    jsonb_build_object('deleted',true,'mergedInto',p_target,'previousProfile',coalesce(old_meta,'{}'::jsonb),
      'previousCustomer',to_jsonb(src),'vehicles',vehicles))
    on conflict(kind,entity_id) do update set payload=excluded.payload,updated_at=now();
end;
$$;

-- Run once per source row. Contact conflicts are queued without changing existing clients.
create or replace function public.testing_import_clients(p_rows jsonb) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare r jsonb; hits text[]; cid text; e text; ph text; counts jsonb := '{"linked":0,"pending":0,"skipped":0}'::jsonb; n int;
begin
  perform pg_advisory_xact_lock(731849205);
  if jsonb_typeof(p_rows)<>'array' then raise exception 'Invalid import'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if exists(select 1 from public.testing_client_imports where id=(r->>'id')::uuid) then
      counts := jsonb_set(counts,'{skipped}',to_jsonb((counts->>'skipped')::int+1)); continue;
    end if;
    e := nullif(lower(trim(r->>'email')),''); ph := nullif(public.testing_phone_key(r->>'phone'),'');
    select coalesce(array_agg(distinct id), '{}') into hits from (
      select id::text as id from public.customer where (e is not null and lower(trim(email))=e) or (ph is not null and public.testing_phone_key(phone)=ph)
      union all select client_id from public.testing_client_contacts where (kind='email' and value=e) or (kind='phone' and value=ph)
    ) matches where not exists(select 1 from public.testing_workspace_meta m where m.kind='client' and m.entity_id=matches.id and m.payload->>'deleted'='true');
    if cardinality(hits)>1 then
      insert into public.testing_client_imports(id,status,payload,candidate_ids) values((r->>'id')::uuid,'pending',r,hits);
      counts := jsonb_set(counts,'{pending}',to_jsonb((counts->>'pending')::int+1)); continue;
    end if;
    cid := public.testing_workspace_resolve_client(r || jsonb_build_object('email',e,'phone',ph,
      'vehicle',coalesce(r->>'vehicle',''),'vehicles',case when coalesce(r->>'vehicle','')<>'' or coalesce(r->>'plate','')<>'' then
      jsonb_build_array(jsonb_build_object('id',r->>'id','name',coalesce(r->>'vehicle',''),'plate',coalesce(r->>'plate',''),'color','','notes','')) else '[]'::jsonb end),r->>'id');
    update public.customer set email=coalesce(nullif(email,''),e), phone=coalesce(nullif(phone,''),ph) where id::text=cid;
    if coalesce(r->>'vehicle','')<>'' or coalesce(r->>'plate','')<>'' then
      perform public.testing_client_add_vehicles(cid,jsonb_build_array(jsonb_build_object('id',r->>'id',
        'name',coalesce(r->>'vehicle',''),'plate',coalesce(r->>'plate',''),'color','','notes','')));
    end if;
    insert into public.testing_client_imports(id,client_id,status) values((r->>'id')::uuid,cid,'linked');
    counts := jsonb_set(counts,'{linked}',to_jsonb((counts->>'linked')::int+1));
  end loop;
  return counts;
end;
$$;
revoke all on function public.testing_client_vehicles(text), public.testing_client_add_vehicles(text,jsonb),
  public.testing_review_client(text,text,text), public.testing_import_clients(jsonb) from public,anon,authenticated;
grant execute on function public.testing_client_vehicles(text), public.testing_client_add_vehicles(text,jsonb),
  public.testing_review_client(text,text,text), public.testing_import_clients(jsonb) to service_role;
