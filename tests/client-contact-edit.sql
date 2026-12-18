begin;
do $test$
declare cid uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
  ph text:='690'||lpad((floor(random()*10000000))::bigint::text,7,'0');
  change jsonb;
begin
  insert into public.customer(id,full_name,email,phone) values(cid,'Phone edit test',null,null);
  insert into public.testing_ignored_contacts(kind,value) values('phone',ph);
  insert into public.testing_workspace_meta(kind,entity_id,payload)
    values('client',cid::text,jsonb_build_object('fallbackPhone',ph));
  change:=jsonb_build_object('kind','client','op','update','id',cid::text,'value',
    jsonb_build_object('id',cid::text,'name','Phone edit test','email',null,'phone',ph,
      'vehicle','','contactEdited',true));
  perform public.testing_workspace_apply_matching(jsonb_build_array(change));
  if not exists(select 1 from public.customer where id=cid and email is null and public.testing_phone_key(phone)=ph)
    or exists(select 1 from public.testing_ignored_contacts where kind='phone' and value=ph)
    or not exists(select 1 from public.testing_client_contacts where client_id=cid::text and kind='phone' and value=ph)
    or exists(select 1 from public.testing_workspace_meta where kind='client' and entity_id=cid::text
      and (payload ? 'contactEdited' or coalesce(payload->>'fallbackPhone','')<>''))
    then raise exception 'Phone-only edit failed'; end if;
  perform public.testing_workspace_apply_matching(jsonb_build_array(change));
  if not exists(select 1 from public.customer where id=cid and public.testing_phone_key(phone)=ph)
    then raise exception 'Repeated phone edit failed'; end if;
  -- A previously ignored number already owned by another client must be protected.
  insert into public.customer(id,full_name,email,phone) values(other_id,'Other test',null,null);
  insert into public.testing_ignored_contacts(kind,value) values('phone',ph);
  begin
    perform public.testing_workspace_apply_matching(jsonb_build_array(
      jsonb_set(jsonb_set(change,'{id}',to_jsonb(other_id::text)),'{value,id}',to_jsonb(other_id::text))));
    raise exception 'Expected contact conflict';
  exception when others then if sqlerrm<>'Contact belongs to another client' then raise; end if; end;
end;
$test$;
rollback;
