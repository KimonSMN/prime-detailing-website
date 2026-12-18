-- Store expected coating life independently from the six-month maintenance schedule.
alter table public.testing_vehicle_coatings
  add column if not exists longevity_min_months integer,
  add column if not exists longevity_max_months integer;
alter table public.testing_vehicle_coatings add constraint testing_coating_longevity_bounds
  check ((longevity_min_months is null and longevity_max_months is null) or
    (longevity_min_months is not null and longevity_min_months between 1 and 1200 and
      (longevity_max_months is null or longevity_max_months between longevity_min_months and 1200)));

create or replace function public.testing_set_coating_longevity(p_id uuid, p_values jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare lo integer; hi integer;
begin
  if jsonb_typeof(p_values)<>'object'
    or (p_values->>'longevityMinMonths' is not null and
      (jsonb_typeof(p_values->'longevityMinMonths')<>'number' or (p_values->>'longevityMinMonths') !~ '^[0-9]{1,4}$'))
    or (p_values->>'longevityMaxMonths' is not null and
      (jsonb_typeof(p_values->'longevityMaxMonths')<>'number' or (p_values->>'longevityMaxMonths') !~ '^[0-9]{1,4}$'))
    then raise exception 'Invalid coating longevity'; end if;
  lo:=(p_values->>'longevityMinMonths')::integer; hi:=(p_values->>'longevityMaxMonths')::integer;
  if (lo is null and hi is not null) or (lo is not null and lo not between 1 and 1200)
    or (hi is not null and (hi<lo or hi>1200)) then raise exception 'Invalid coating longevity'; end if;
  update public.testing_vehicle_coatings set longevity_min_months=lo,longevity_max_months=hi,updated_at=now() where id=p_id;
end;
$$;

alter function public.testing_change_vehicle_coating(jsonb) rename to testing_change_vehicle_coating_base;
create function public.testing_change_vehicle_coating(p_action jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
begin
  perform public.testing_change_vehicle_coating_base(p_action);
  if p_action->>'action' in ('create','update') and
    (p_action ? 'longevityMinMonths' or p_action ? 'longevityMaxMonths') then
    perform public.testing_set_coating_longevity((p_action->>'id')::uuid,p_action);
  end if;
end;
$$;

alter function public.testing_apply_visit_coatings(jsonb) rename to testing_apply_visit_coatings_base;
create function public.testing_apply_visit_coatings(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; clean jsonb:='[]'; entry record; coating_id uuid;
begin
  perform pg_advisory_xact_lock(731849205);
  for ch in select * from jsonb_array_elements(p_changes) loop
    v:=ch->'value';
    if ch->>'kind'='booking' and jsonb_typeof(v)='object' then
      ch:=ch || jsonb_build_object('value',v - 'coatingLongevity');
    end if;
    clean:=clean || jsonb_build_array(ch);
  end loop;
  perform public.testing_apply_visit_coatings_base(clean);
  for ch in select * from jsonb_array_elements(p_changes) loop
    v:=ch->'value';
    if ch->>'kind'='booking' and ch->>'op' in ('create','update') and jsonb_typeof(v->'coatingLongevity')='object' then
      for entry in select key,value from jsonb_each(v->'coatingLongevity') loop
        if not exists(select 1 from jsonb_array_elements_text(coalesce(v->'coatingTypesToLog','[]')) x where x=entry.key)
          then raise exception 'Invalid coating longevity'; end if;
        select id into coating_id from public.testing_vehicle_coatings
          where source_booking_id=(ch->>'id')::uuid and lower(coating_type)=lower(entry.key) limit 1;
        if coating_id is not null then perform public.testing_set_coating_longevity(coating_id,entry.value); end if;
      end loop;
    end if;
  end loop;
end;
$$;
revoke all on function public.testing_set_coating_longevity(uuid,jsonb),public.testing_change_vehicle_coating(jsonb),
  public.testing_change_vehicle_coating_base(jsonb),public.testing_apply_visit_coatings(jsonb),
  public.testing_apply_visit_coatings_base(jsonb) from public,anon,authenticated;
grant execute on function public.testing_set_coating_longevity(uuid,jsonb),public.testing_change_vehicle_coating(jsonb),
  public.testing_change_vehicle_coating_base(jsonb),public.testing_apply_visit_coatings(jsonb),
  public.testing_apply_visit_coatings_base(jsonb) to service_role;
