-- Store visits without contact details separately from client profiles.
-- Existing clients and bookings remain untouched.
create table if not exists public.testing_unlinked_bookings (
  id uuid primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.testing_unlinked_bookings enable row level security;
revoke all on public.testing_unlinked_bookings from public, anon, authenticated;
grant all on public.testing_unlinked_bookings to service_role;

create or replace function public.testing_workspace_apply_with_unlinked(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare change jsonb; regular jsonb := '[]'::jsonb; eid uuid; v jsonb; op text;
begin
  perform pg_advisory_xact_lock(731849205);
  for change in select * from jsonb_array_elements(p_changes) loop
    v:=change->'value'; op:=change->>'op';
    if change->>'kind'='booking' and (
      exists(select 1 from public.testing_unlinked_bookings where id::text=change->>'id')
      or (op='create' and nullif(v->>'clientId','') is null)
    ) then
      eid:=(change->>'id')::uuid;
      if op='delete' then
        delete from public.testing_unlinked_bookings where id=eid;
      elsif op in ('create','update') then
        if coalesce(trim(v->>'clientName'),'')='' or nullif(v->>'clientId','') is not null then
          raise exception 'Invalid unlinked booking';
        end if;
        if exists(select 1 from public.booking where id=eid) then raise exception 'Booking ID collision'; end if;
        insert into public.testing_unlinked_bookings(id,payload) values(eid,v)
          on conflict (id) do update set payload=excluded.payload,updated_at=now();
      else raise exception 'Invalid booking action'; end if;
    else
      regular:=regular || jsonb_build_array(change);
    end if;
  end loop;
  if jsonb_array_length(regular)>0 then perform public.testing_workspace_apply(regular); end if;
end;
$$;

create or replace function public.testing_delete_unlinked_completed(p_id uuid)
returns boolean language plpgsql set search_path=public,pg_temp as $$
begin
  perform pg_advisory_xact_lock(731849205);
  if not exists(select 1 from public.testing_unlinked_bookings where id=p_id) then return false; end if;
  if not exists(select 1 from public.testing_unlinked_bookings where id=p_id and payload->>'status'='Completed') then
    raise exception 'Booking no longer completed';
  end if;
  delete from public.testing_unlinked_bookings where id=p_id;
  return true;
end;
$$;
revoke all on function public.testing_workspace_apply_with_unlinked(jsonb),
  public.testing_delete_unlinked_completed(uuid) from public,anon,authenticated;
grant execute on function public.testing_workspace_apply_with_unlinked(jsonb),
  public.testing_delete_unlinked_completed(uuid) to service_role;
