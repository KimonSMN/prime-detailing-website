-- Skipping advances the suggestion without recording a completed maintenance.
create table public.testing_coating_maintenance_skips (
  coating_id uuid not null references public.testing_vehicle_coatings(id) on delete cascade,
  base_due date not null,
  due_on date not null,
  skipped_at timestamptz not null default now(),
  primary key (coating_id, base_due, due_on)
);
alter table public.testing_coating_maintenance_skips enable row level security;
revoke all on public.testing_coating_maintenance_skips from public, anon, authenticated;
grant all on public.testing_coating_maintenance_skips to service_role;

create function public.testing_change_coating_maintenance_skip(p_id uuid, p_action text, p_due_on date)
returns void language plpgsql set search_path=public,pg_temp as $$
declare c public.testing_vehicle_coatings%rowtype; due date; previous_due date; expires date;
begin
  perform pg_advisory_xact_lock(731849205);
  select * into c from public.testing_vehicle_coatings where id=p_id for update;
  if not found then raise exception 'Coating not found'; end if;
  due:=c.next_due;
  expires:=(c.applied_on+make_interval(months=>c.longevity_min_months))::date;
  while exists(select 1 from public.testing_coating_maintenance_skips
    where coating_id=p_id and base_due=c.next_due and due_on=due) loop
    previous_due:=due;
    due:=(due+interval '12 months')::date;
  end loop;
  if p_action='skip' then
    if p_due_on is distinct from due or (expires is not null and
      (due>=expires or (now() at time zone 'Europe/Athens')::date>=expires)) then
      raise exception 'Maintenance suggestion changed';
    end if;
    insert into public.testing_coating_maintenance_skips(coating_id,base_due,due_on)
      values(p_id,c.next_due,due);
  elsif p_action='undo' then
    if previous_due is null or p_due_on is distinct from previous_due then
      raise exception 'Maintenance suggestion changed';
    end if;
    delete from public.testing_coating_maintenance_skips
      where coating_id=p_id and base_due=c.next_due and due_on=previous_due;
  else
    raise exception 'Invalid maintenance skip action';
  end if;
end;
$$;
revoke all on function public.testing_change_coating_maintenance_skip(uuid,text,date) from public,anon,authenticated;
grant execute on function public.testing_change_coating_maintenance_skip(uuid,text,date) to service_role;
