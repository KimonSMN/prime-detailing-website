-- Run after the import notes migration. All fixture changes are rolled back.
begin;
do $test$
declare cid text:=gen_random_uuid()::text; bid text:=gen_random_uuid()::text;
  c public.customer%rowtype; b public.booking%rowtype;
  imported text:=E'Source: Detailing Clients, row 47\r\nSource hm: No\r\nSource time taken: 3\r\nReview: Contact shared with a different name\r\nCleaned leather seats.';
begin
  if public.testing_clean_import_notes(imported)<>'Cleaned leather seats.'
    or public.testing_clean_import_notes('Review: inspect paint')<>'Review: inspect paint'
    then raise exception 'Note cleanup failed'; end if;
  select * into c from jsonb_populate_record(null::public.customer,jsonb_build_object(
    'id',cid,'full_name','Notes test','email',cid||'@example.invalid','phone',''));
  insert into public.customer(id,full_name,email,phone) values(c.id,c.full_name,c.email,c.phone);
  select * into b from jsonb_populate_record(null::public.booking,jsonb_build_object(
    'id',bid,'customer_id',cid,'preferred_at','2025-01-15T10:00:00Z','status','completed','vehicle_info','Test','notes',imported));
  insert into public.booking(id,customer_id,preferred_at,status,vehicle_info,notes)
    values(b.id,b.customer_id,b.preferred_at,b.status,b.vehicle_info,b.notes);
  if not exists(select 1 from public.booking where id=bid::uuid and notes='Cleaned leather seats.')
    then raise exception 'Booking trigger failed'; end if;
end;
$test$;
rollback;
