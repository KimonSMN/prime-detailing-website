-- Split combined vehicle names when client metadata is written.
create or replace function public.testing_split_client_vehicles() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare v jsonb; part text; parts text[]; output jsonb := '[]'::jsonb; item jsonb; i integer;
begin
  if new.kind <> 'client' or jsonb_typeof(new.payload->'vehicles') is distinct from 'array' then return new; end if;
  for v in select * from jsonb_array_elements(new.payload->'vehicles') loop
    parts := regexp_split_to_array(coalesce(v->>'name',''),
      E'\\s+(and|και|κι)\\s+|\\s*[&+]\\s*|[;\\n]+|\\s+/\\s+|,\\s*(?=(alfa|audi|aston|bentley|bmw|bugatti|cadillac|chevrolet|citroen|citroën|cupra|dacia|dodge|ds|ferrari|fiat|ford|honda|hyundai|infiniti|jaguar|jeep|kia|lamborghini|land|lexus|lotus|maserati|mazda|mclaren|mercedes|mini|mitsubishi|nissan|opel|peugeot|porsche|range|renault|rolls|seat|skoda|škoda|smart|subaru|suzuki|tesla|toyota|volkswagen|vw|volvo|mg|byd)(\\s|,|$))','i');
    i:=0;
    foreach part in array parts loop
      part:=trim(part);
      if part='' then continue; end if;
      if i=0 then item:=v || jsonb_build_object('name',part);
      else item:=jsonb_build_object('id',gen_random_uuid()::text,'name',part,'color','','plate','','notes',''); end if;
      output:=output || jsonb_build_array(item);
      i:=i+1;
    end loop;
    if i=0 then output:=output || jsonb_build_array(v); end if;
  end loop;
  new.payload:=new.payload || jsonb_build_object('vehicles',output,'vehicle',coalesce(output->0->>'name',''));
  return new;
end;
$$;
revoke all on function public.testing_split_client_vehicles() from public,anon,authenticated;
drop trigger if exists testing_split_client_vehicles on public.testing_workspace_meta;
create trigger testing_split_client_vehicles before insert or update of payload on public.testing_workspace_meta
for each row execute function public.testing_split_client_vehicles();
