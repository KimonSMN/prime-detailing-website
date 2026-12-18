-- Annual maintenance is an admin-bookable service, hidden from public booking.
insert into public.service(id,name,base_price,duration_min,active)
values('c0a71000-0000-4000-8000-000000000001','[Testing] Coating annual maintenance',0,60,false)
on conflict(id) do nothing;
insert into public.testing_workspace_meta(kind,entity_id,payload)
values('catalog','c0a71000-0000-4000-8000-000000000001',jsonb_build_object(
  'testingManaged',true,'type','service','name','Coating annual maintenance',
  'description','Annual maintenance for existing ceramic coatings.',
  'bookingDescription','Annual maintenance for existing ceramic coatings.',
  'price',0,'quote',true,'duration','1 hour','durationMinutes',60,'enabled',false,'adminOnly',true,
  'compatible','[]'::jsonb,'sortOrder',9990))
on conflict(kind,entity_id) do nothing;

alter table public.testing_vehicle_coatings add column annual_maintained_on date;
alter table public.testing_vehicle_coatings drop column next_due;
alter table public.testing_vehicle_coatings add column next_due date generated always as (
  (case when annual_maintained_on is not null and annual_maintained_on >= coalesce(last_maintained_on,applied_on)
    then annual_maintained_on + interval '12 months'
    else coalesce(last_maintained_on,applied_on) + interval '6 months' end)::date
) stored;
create index testing_vehicle_coatings_due_idx on public.testing_vehicle_coatings(next_due);

-- Keep a link to the completed booking so corrections and deletions can reverse it.
create table public.testing_coating_annual_visits (
  booking_id uuid not null references public.booking(id) on delete cascade,
  coating_id uuid not null references public.testing_vehicle_coatings(id) on delete cascade,
  maintained_on date not null,
  primary key(booking_id,coating_id)
);
alter table public.testing_coating_annual_visits enable row level security;
revoke all on public.testing_coating_annual_visits from public,anon,authenticated;
grant all on public.testing_coating_annual_visits to service_role;
create index on public.testing_coating_annual_visits(coating_id);

create function public.testing_refresh_annual_coating_date() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare cid uuid;
begin
  if tg_op='DELETE' then cid:=old.coating_id; else cid:=new.coating_id; end if;
  update public.testing_vehicle_coatings set annual_maintained_on=(
    select max(maintained_on) from public.testing_coating_annual_visits where coating_id=cid
  ),updated_at=now() where id=cid;
  return null;
end;
$$;
create trigger testing_annual_coating_date after insert or delete on public.testing_coating_annual_visits
for each row execute function public.testing_refresh_annual_coating_date();

alter function public.testing_apply_visit_coatings(jsonb) rename to testing_apply_visit_coatings_before_annual;
create function public.testing_apply_visit_coatings(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; bid uuid; cid uuid; vid text; visit_date date; ids jsonb; chosen uuid;
begin
  perform pg_advisory_xact_lock(731849205);
  perform public.testing_apply_visit_coatings_before_annual(p_changes);
  for ch in select * from jsonb_array_elements(p_changes) loop
    if ch->>'kind'<>'booking' then continue; end if;
    bid:=(ch->>'id')::uuid;
    delete from public.testing_coating_annual_visits where booking_id=bid;
    if ch->>'op'='delete' then continue; end if;
    v:=ch->'value';
    if v->>'status'<>'Completed' or not exists(
      select 1 from public.booking_service where booking_id=bid
        and service_id='c0a71000-0000-4000-8000-000000000001'::uuid
    ) then continue; end if;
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
    for chosen in select distinct x::uuid from jsonb_array_elements_text(ids) x loop
      if not exists(select 1 from public.testing_vehicle_coatings where id=chosen and client_id=cid and vehicle_id=vid
        and applied_on<=visit_date and (longevity_min_months is null or
          (applied_on+make_interval(months=>longevity_min_months))::date>=visit_date))
        then raise exception 'Selected coating is not active on the visit date'; end if;
      insert into public.testing_coating_annual_visits(booking_id,coating_id,maintained_on) values(bid,chosen,visit_date);
    end loop;
  end loop;
end;
$$;
revoke all on function public.testing_refresh_annual_coating_date(),public.testing_apply_visit_coatings(jsonb),
  public.testing_apply_visit_coatings_before_annual(jsonb) from public,anon,authenticated;
grant execute on function public.testing_apply_visit_coatings(jsonb),public.testing_apply_visit_coatings_before_annual(jsonb) to service_role;
