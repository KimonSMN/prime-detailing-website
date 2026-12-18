-- An explicit edit can reclaim a previously ignored contact for one client.
-- Keep shared contacts excluded until an administrator selects them.
alter function public.testing_workspace_apply_matching(jsonb)
  rename to testing_workspace_apply_matching_before_contact_edit;

create function public.testing_workspace_apply_matching(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; result jsonb:='[]'; cid text; e text; ph text;
begin
  perform pg_advisory_xact_lock(731849205);
  for ch in select * from jsonb_array_elements(p_changes) loop
    v:=ch->'value'; cid:=ch->>'id';
    if ch->>'kind'='client' and ch->>'op'='update' and v->>'contactEdited'='true' then
      e:=lower(trim(coalesce(v->>'email','')));
      ph:=public.testing_phone_key(v->>'phone');
      if e='kimonsmirlianos@gmail.com' then e:=''; end if;
      if exists(select 1 from public.testing_ignored_contacts where kind='email' and value=e)
        or exists(select 1 from public.testing_ignored_contacts where kind='phone' and value=ph) then
        if exists(select 1 from public.customer c where c.id::text<>cid and
          ((e<>'' and lower(trim(c.email))=e) or (ph<>'' and public.testing_phone_key(c.phone)=ph))
          and not exists(select 1 from public.testing_workspace_meta m where m.kind='client'
            and m.entity_id=c.id::text and m.payload->>'deleted'='true'))
          or exists(select 1 from public.testing_client_contacts t where t.client_id<>cid and
            ((t.kind='email' and e<>'' and t.value=e) or (t.kind='phone' and ph<>'' and t.value=ph)))
          then raise exception 'Contact belongs to another client'; end if;
        if e<>'' then delete from public.testing_ignored_contacts where kind='email' and value=e; end if;
        if ph<>'' then delete from public.testing_ignored_contacts where kind='phone' and value=ph; end if;
      end if;
      v:=(v-'contactEdited')||jsonb_build_object('fallbackEmail','','fallbackPhone','','reentry',false);
      ch:=ch||jsonb_build_object('value',v);
    end if;
    result:=result||jsonb_build_array(ch);
  end loop;
  perform public.testing_workspace_apply_matching_before_contact_edit(result);
end;
$$;
revoke all on function public.testing_workspace_apply_matching(jsonb),
  public.testing_workspace_apply_matching_before_contact_edit(jsonb) from public,anon,authenticated;
grant execute on function public.testing_workspace_apply_matching(jsonb),
  public.testing_workspace_apply_matching_before_contact_edit(jsonb) to service_role;
