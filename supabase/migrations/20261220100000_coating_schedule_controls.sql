-- An admin can override the next suggested date without changing the coating.
alter table public.testing_vehicle_coatings
  add column suggested_maintenance_on date;

create function public.testing_reset_coating_schedule_override()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  if new.applied_on is distinct from old.applied_on
    or new.last_maintained_on is distinct from old.last_maintained_on
    or new.annual_maintained_on is distinct from old.annual_maintained_on then
    new.suggested_maintenance_on:=null;
  end if;
  return new;
end;
$$;
create trigger testing_reset_coating_schedule_override
before update on public.testing_vehicle_coatings
for each row execute function public.testing_reset_coating_schedule_override();

create function public.testing_set_coating_next_due(p_id uuid, p_due_on date)
returns void language plpgsql set search_path=public,pg_temp as $$
declare c public.testing_vehicle_coatings%rowtype; expires date;
begin
  perform pg_advisory_xact_lock(731849205);
  select * into c from public.testing_vehicle_coatings where id=p_id for update;
  if not found then raise exception 'Coating not found'; end if;
  expires:=(c.applied_on+make_interval(months=>c.longevity_min_months))::date;
  if p_due_on is null or p_due_on<greatest(c.applied_on,c.last_maintained_on,c.annual_maintained_on)
    or (expires is not null and p_due_on>=expires) then
    raise exception 'Invalid maintenance date';
  end if;
  update public.testing_vehicle_coatings set suggested_maintenance_on=p_due_on,updated_at=now() where id=p_id;
  delete from public.testing_coating_maintenance_skips where coating_id=p_id and base_due=p_due_on;
end;
$$;

create or replace function public.testing_change_coating_maintenance_skip(p_id uuid, p_action text, p_due_on date)
returns void language plpgsql set search_path=public,pg_temp as $$
declare c public.testing_vehicle_coatings%rowtype; base date; due date; previous_due date; expires date;
begin
  perform pg_advisory_xact_lock(731849205);
  select * into c from public.testing_vehicle_coatings where id=p_id for update;
  if not found then raise exception 'Coating not found'; end if;
  base:=coalesce(c.suggested_maintenance_on,c.next_due);
  select max(due_on) into previous_due from public.testing_coating_maintenance_skips
    where coating_id=p_id and base_due=base;
  due:=case when previous_due is null then base else (previous_due+interval '6 months')::date end;
  expires:=(c.applied_on+make_interval(months=>c.longevity_min_months))::date;
  if p_action='skip' then
    if p_due_on is distinct from due or (expires is not null and
      (due>=expires or (now() at time zone 'Europe/Athens')::date>=expires)) then
      raise exception 'Maintenance suggestion changed';
    end if;
    insert into public.testing_coating_maintenance_skips(coating_id,base_due,due_on)
      values(p_id,base,due);
  elsif p_action='undo' then
    if previous_due is null or p_due_on is distinct from previous_due then
      raise exception 'Maintenance suggestion changed';
    end if;
    delete from public.testing_coating_maintenance_skips
      where coating_id=p_id and base_due=base and due_on=previous_due;
  else
    raise exception 'Invalid maintenance skip action';
  end if;
end;
$$;
revoke all on function public.testing_reset_coating_schedule_override(),public.testing_set_coating_next_due(uuid,date),
  public.testing_change_coating_maintenance_skip(uuid,text,date) from public,anon,authenticated;
grant execute on function public.testing_set_coating_next_due(uuid,date),
  public.testing_change_coating_maintenance_skip(uuid,text,date) to service_role;
