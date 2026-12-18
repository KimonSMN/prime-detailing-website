-- Apply the same name matching to every profile, including unique single-name entries.
-- Ambiguous names must remain separate until their contact details identify a client.
create or replace function public.testing_find_client_by_name(p_name text) returns text
language plpgsql stable set search_path=public,pg_temp as $fn$
declare k text:=public.testing_client_name_key(p_name); result text;
begin
  if k='' then return null; end if;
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

revoke all on function public.testing_find_client_by_name(text) from public,anon,authenticated;
grant execute on function public.testing_find_client_by_name(text) to service_role;
