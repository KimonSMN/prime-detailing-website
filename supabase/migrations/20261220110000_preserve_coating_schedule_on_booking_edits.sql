-- Keep a custom reminder when an unrelated booking edit leaves maintenance unchanged.
drop trigger testing_annual_coating_date on public.testing_coating_annual_visits;
create trigger testing_annual_coating_date after insert or update or delete on public.testing_coating_annual_visits
for each row execute function public.testing_refresh_annual_coating_date();

create or replace function public.testing_apply_visit_coatings(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; bid uuid; cid uuid; vid text; visit_date date; ids jsonb; chosen uuid; chosen_ids uuid[];
begin
  perform pg_advisory_xact_lock(731849205);
  perform public.testing_apply_visit_coatings_before_annual(p_changes);
  for ch in select * from jsonb_array_elements(p_changes) loop
    if ch->>'kind'<>'booking' then continue; end if;
    bid:=(ch->>'id')::uuid;
    v:=ch->'value';
    if ch->>'op'='delete' or v->>'status' is distinct from 'Completed' or not exists(
      select 1 from public.booking_service where booking_id=bid
        and service_id='c0a71000-0000-4000-8000-000000000001'::uuid
    ) then
      delete from public.testing_coating_annual_visits where booking_id=bid;
      continue;
    end if;
    select customer_id,(preferred_at at time zone 'Europe/Athens')::date into cid,visit_date
      from public.booking where id=bid;
    vid:=nullif(v->>'vehicleId','');
    if cid is null or vid is null or visit_date is null or visit_date>(now() at time zone 'Europe/Athens')::date
      then raise exception 'Annual maintenance requires a completed visit and linked vehicle'; end if;
    ids:=v->'maintenanceCoatingIds';
    if ids is null or ids='null'::jsonb then
      select coalesce(jsonb_agg(id),'[]'::jsonb) into ids from public.testing_vehicle_coatings
      where client_id=cid and vehicle_id=vid and applied_on<=visit_date
        and (longevity_min_months is null or (applied_on+make_interval(months=>longevity_min_months))::date>=visit_date);
    end if;
    if jsonb_typeof(ids)<>'array' or jsonb_array_length(ids)=0 then
      raise exception 'Select at least one active coating for annual maintenance'; end if;
    select array_agg(distinct x::uuid) into chosen_ids from jsonb_array_elements_text(ids) x;
    foreach chosen in array chosen_ids loop
      if not exists(select 1 from public.testing_vehicle_coatings where id=chosen and client_id=cid and vehicle_id=vid
        and applied_on<=visit_date and (longevity_min_months is null or
          (applied_on+make_interval(months=>longevity_min_months))::date>=visit_date))
        then raise exception 'Selected coating is not active on the visit date'; end if;
    end loop;
    delete from public.testing_coating_annual_visits
      where booking_id=bid and not (coating_id=any(chosen_ids));
    insert into public.testing_coating_annual_visits(booking_id,coating_id,maintained_on)
      select bid, unnest(chosen_ids), visit_date
      on conflict(booking_id,coating_id) do update set maintained_on=excluded.maintained_on
      where testing_coating_annual_visits.maintained_on is distinct from excluded.maintained_on;
  end loop;
end;
$$;
revoke all on function public.testing_apply_visit_coatings(jsonb) from public,anon,authenticated;
grant execute on function public.testing_apply_visit_coatings(jsonb) to service_role;
