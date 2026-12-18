-- Match Greek names and common Greeklish spellings consistently.
create or replace function public.testing_client_name_key(value text) returns text
language plpgsql immutable parallel safe set search_path=public,pg_temp as $fn$
declare n text := lower(normalize(coalesce(value,''),NFKD)); result text;
begin
  n:=regexp_replace(n,'[̀-ͯ]','','g');
  n:=replace(n,'μπ','mp');
  n:=replace(n,'ντ','nt');
  n:=replace(n,'γκ','gk');
  n:=replace(n,'γγ','ng');
  n:=replace(n,'ου','ou');
  n:=replace(n,'αι','e');
  n:=replace(n,'ει','i');
  n:=replace(n,'οι','i');
  n:=replace(n,'υι','i');
  n:=replace(n,'αυ','av');
  n:=replace(n,'ευ','ev');
  n:=replace(n,'ηυ','iv');
  n:=replace(n,'θ','th');
  n:=replace(n,'ξ','ks');
  n:=replace(n,'φ','f');
  n:=replace(n,'χ','ch');
  n:=replace(n,'ψ','ps');
  n:=replace(n,'α','a');
  n:=replace(n,'β','v');
  n:=replace(n,'γ','g');
  n:=replace(n,'δ','d');
  n:=replace(n,'ε','e');
  n:=replace(n,'ζ','z');
  n:=replace(n,'η','i');
  n:=replace(n,'ι','i');
  n:=replace(n,'κ','k');
  n:=replace(n,'λ','l');
  n:=replace(n,'μ','m');
  n:=replace(n,'ν','n');
  n:=replace(n,'ο','o');
  n:=replace(n,'π','p');
  n:=replace(n,'ρ','r');
  n:=replace(n,'σ','s');
  n:=replace(n,'ς','s');
  n:=replace(n,'τ','t');
  n:=replace(n,'υ','i');
  n:=replace(n,'ω','o');
  n:=regexp_replace(n,'ph','f','g');
  n:=regexp_replace(n,'kh','ch','g');
  n:=regexp_replace(n,'(^|[^ct])h',$r$\1ch$r$,'g');
  n:=regexp_replace(n,'gi([aeou])',$r$i\1$r$,'g');
  n:=regexp_replace(n,'(^|[^a-z])j(?=[aeou])',$r$\1i$r$,'g');
  n:=replace(n,'y','i'); n:=replace(n,'ou','u');
  n:=regexp_replace(n,'c(?!h)','k','g'); n:=replace(n,'x','ks');
  n:=replace(n,'mp','mb'); n:=regexp_replace(n,'(?<!m)b','mb','g');
  n:=replace(n,'nt','nd'); n:=replace(n,'gk','g');
  n:=regexp_replace(n,'v([kpstf])',$r$f\1$r$,'g');
  n:=regexp_replace(n,$r$([a-z])\1+$r$,$r$\1$r$,'g');
  n:=regexp_replace(n,'[^a-z0-9]+',' ','g');
  select string_agg(word,' ' order by word collate "C") into result
    from unnest(regexp_split_to_array(trim(n),' +')) word where word<>'';
  return coalesce(result,'');
end;
$fn$;

create or replace function public.testing_find_client_by_name(p_name text) returns text
language plpgsql stable set search_path=public,pg_temp as $fn$
declare k text:=public.testing_client_name_key(p_name); result text;
begin
  if position(' ' in k)=0 then return null; end if;
  select min(c.id::text) into result from public.customer c
    left join public.testing_workspace_meta m on m.kind='client' and m.entity_id=c.id::text
    where coalesce(m.payload->>'deleted','false')<>'true'
      and (public.testing_client_name_key(c.full_name)=k or exists(
        select 1 from jsonb_array_elements_text(coalesce(m.payload->'nameAliases','[]'::jsonb)) a
          where public.testing_client_name_key(a)=k))
    having count(*)=1;
  return result;
end;
$fn$;

create or replace function public.testing_workspace_resolve_client(p jsonb, p_new_id text default null) returns text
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
    if cid is null then select client_id into cid from public.testing_client_contacts where kind='email' and value=e; end if;
  end if;
  if cid is null and ph <> '' then
    select id::text into cid from public.customer where public.testing_phone_key(phone)=ph order by id::text limit 1;
    if cid is null then select client_id into cid from public.testing_client_contacts where kind='phone' and value=ph; end if;
  end if;
  if cid is not null and ph<>'' and exists(
    select 1 from public.customer other where other.id::text<>cid and public.testing_phone_key(other.phone)=ph
    union all select 1 from public.testing_client_contacts where kind='phone' and value=ph and client_id<>cid
  ) then raise exception 'Conflicting client contacts'; end if;
  if cid is null then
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

revoke all on function public.testing_client_name_key(text),public.testing_find_client_by_name(text),
  public.testing_workspace_resolve_client(jsonb,text) from public,anon,authenticated;
grant execute on function public.testing_client_name_key(text),public.testing_find_client_by_name(text),
  public.testing_workspace_resolve_client(jsonb,text) to service_role;
