-- A contact match takes precedence over a name match. Shared contacts remain
-- excluded until an administrator explicitly chooses one for a merged profile.
create or replace function public.testing_matching_client_ids(p jsonb, p_exclude text default null)
returns text[] language plpgsql stable set search_path=public,pg_temp as $$
declare hits text[]; name_hit text;
begin
  with emails as (
    select lower(trim(x)) value from (select p->>'email' x union all
      select jsonb_array_elements_text(coalesce(p->'emails','[]'))) q where coalesce(trim(x),'')<>''
  ), phones as (
    select public.testing_phone_key(x) value from (select p->>'phone' x union all
      select jsonb_array_elements_text(coalesce(p->'phones','[]'))) q
  ), usable_emails as (
    select value from emails where value<>'kimonsmirlianos@gmail.com'
      and not exists(select 1 from public.testing_ignored_contacts i where i.kind='email' and i.value=emails.value)
  ), usable_phones as (
    select value from phones where value<>'' and not exists(
      select 1 from public.testing_ignored_contacts i where i.kind='phone' and i.value=phones.value)
  )
  select coalesce(array_agg(c.id::text order by c.id::text),'{}'::text[]) into hits
  from public.customer c left join public.testing_workspace_meta m on m.kind='client' and m.entity_id=c.id::text
  where c.id::text is distinct from p_exclude and coalesce(m.payload->>'deleted','false')<>'true'
    and (lower(trim(c.email)) in (select value from usable_emails)
      or public.testing_phone_key(c.phone) in (select value from usable_phones)
      or exists(select 1 from public.testing_client_contacts t where t.client_id=c.id::text and
        ((t.kind='email' and t.value in (select value from usable_emails))
          or (t.kind='phone' and t.value in (select value from usable_phones)))));
  if cardinality(hits)>0 then return hits; end if;
  -- Preserve the existing unique-name fallback when no contact matches.
  name_hit:=public.testing_find_client_by_name(p->>'name');
  if name_hit is not null and name_hit is distinct from p_exclude then return array[name_hit]; end if;
  return '{}'::text[];
end;
$$;

create function public.testing_merge_clients_selected(p_target text,p_sources text[],p_name text,p_email text,p_phone text)
returns void language plpgsql set search_path=public,pg_temp as $$
declare e text:=lower(trim(coalesce(p_email,''))); ph text:=public.testing_phone_key(p_phone);
  selected text[]:=array_append(p_sources,p_target); meta jsonb;
begin
  perform pg_advisory_xact_lock(731849205);
  if p_target is null or coalesce(cardinality(p_sources),0)<1 or cardinality(p_sources)>99
    or p_target=any(p_sources) or cardinality(p_sources)<>(select count(distinct x) from unnest(p_sources) x)
    or coalesce(trim(p_name),'')='' or length(trim(p_name))>200 or length(e)>320 or length(ph)>15
    or (e<>'' and (e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or e='kimonsmirlianos@gmail.com'))
    or (ph<>'' and length(ph)<7)
    or (e='' and ph='')
    then raise exception 'Invalid merge details'; end if;
  if (select count(*) from public.customer c where c.id::text=any(selected)
    and not exists(select 1 from public.testing_workspace_meta m where m.kind='client' and m.entity_id=c.id::text
      and m.payload->>'deleted'='true'))<>cardinality(selected) then raise exception 'Client selection changed'; end if;
  if exists(select 1 from public.customer c where not(c.id::text=any(selected)) and
    ((e<>'' and lower(trim(c.email))=e) or (ph<>'' and public.testing_phone_key(c.phone)=ph))
    and not exists(select 1 from public.testing_workspace_meta m where m.kind='client' and m.entity_id=c.id::text and m.payload->>'deleted'='true'))
    or exists(select 1 from public.testing_client_contacts t where not(t.client_id=any(selected))
      and ((t.kind='email' and e<>'' and t.value=e) or (t.kind='phone' and ph<>'' and t.value=ph)))
    then raise exception 'Contact belongs to another client'; end if;
  perform public.testing_merge_matching_clients(p_target,p_sources);
  -- The chosen details become the only active contact identifiers for this profile.
  delete from public.testing_client_contacts where client_id=p_target;
  if e<>'' then delete from public.testing_ignored_contacts where kind='email' and value=e; end if;
  if ph<>'' then delete from public.testing_ignored_contacts where kind='phone' and value=ph; end if;
  update public.customer set full_name=trim(p_name),email=nullif(e,''),phone=nullif(ph,'') where id::text=p_target;
  select payload into meta from public.testing_workspace_meta where kind='client' and entity_id=p_target;
  update public.testing_workspace_meta set payload=(coalesce(meta,'{}') - 'emails' - 'phones') ||
    jsonb_build_object('fallbackEmail','','fallbackPhone','','reentry',false),updated_at=now()
    where kind='client' and entity_id=p_target;
  perform public.testing_workspace_register_contacts(p_target,jsonb_build_object('email',e,'phone',ph));
end;
$$;
revoke all on function public.testing_matching_client_ids(jsonb,text),
  public.testing_merge_clients_selected(text,text[],text,text,text) from public,anon,authenticated;
grant execute on function public.testing_matching_client_ids(jsonb,text),
  public.testing_merge_clients_selected(text,text[],text,text,text) to service_role;
