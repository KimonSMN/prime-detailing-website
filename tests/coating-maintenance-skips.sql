-- Run with the skip migration. All fixture changes are rolled back.
begin;
do $test$
declare cid uuid:=gen_random_uuid(); coating uuid:=gen_random_uuid(); boundary uuid:=gen_random_uuid();
  today date:=(now() at time zone 'Europe/Athens')::date; first_due date; second_due date;
begin
  insert into public.customer(id,full_name,email,phone) values(cid,'Skip test',null,null);
  insert into public.testing_vehicle_coatings(id,client_id,vehicle_id,coating_type,applied_on,longevity_min_months)
    values(coating,cid,'test-car','Paint / exterior',(today-interval '2 months')::date,36);
  select next_due into first_due from public.testing_vehicle_coatings where id=coating;
  perform public.testing_change_coating_maintenance_skip(coating,'skip',first_due);
  second_due:=(first_due+interval '12 months')::date;
  perform public.testing_change_coating_maintenance_skip(coating,'skip',second_due);
  if (select count(*) from public.testing_coating_maintenance_skips where coating_id=coating)<>2
    or not exists(select 1 from public.testing_vehicle_coatings where id=coating and next_due=first_due and last_maintained_on is null)
    then raise exception 'Skip changed maintenance history'; end if;
  begin
    perform public.testing_change_coating_maintenance_skip(coating,'undo',first_due);
    raise exception 'Expected undo conflict';
  exception when others then if sqlerrm<>'Maintenance suggestion changed' then raise; end if; end;
  perform public.testing_change_coating_maintenance_skip(coating,'undo',second_due);
  perform public.testing_change_coating_maintenance_skip(coating,'undo',first_due);
  if exists(select 1 from public.testing_coating_maintenance_skips where coating_id=coating) then raise exception 'Undo failed'; end if;
  insert into public.testing_vehicle_coatings(id,client_id,vehicle_id,coating_type,applied_on,annual_maintained_on,longevity_min_months)
    values(boundary,cid,'test-car','Wheels',(today-interval '2 months')::date,(today+interval '4 months')::date,18);
  select next_due into first_due from public.testing_vehicle_coatings where id=boundary;
  begin
    perform public.testing_change_coating_maintenance_skip(boundary,'skip',first_due);
    raise exception 'Expected expiry conflict';
  exception when others then if sqlerrm<>'Maintenance suggestion changed' then raise; end if; end;
end;
$test$;
rollback;
