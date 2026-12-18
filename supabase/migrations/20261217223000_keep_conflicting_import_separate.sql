-- A reviewed import may be left unlinked when its contact fields identify different people.
alter table public.testing_client_imports add column if not exists resolution text;

create or replace function public.testing_keep_import_separate(p_source uuid) returns void
language plpgsql set search_path=public,pg_temp as $$
begin
  perform pg_advisory_xact_lock(731849205);
  update public.testing_client_imports
    set status='resolved', client_id=null, resolution='kept_separate'
    where id=p_source and status='pending';
  if not found then raise exception 'Invalid import review'; end if;
end;
$$;
revoke all on function public.testing_keep_import_separate(uuid) from public,anon,authenticated;
grant execute on function public.testing_keep_import_separate(uuid) to service_role;
