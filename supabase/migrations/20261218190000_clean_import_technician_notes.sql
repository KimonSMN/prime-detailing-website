-- Remove spreadsheet bookkeeping from technician notes while keeping real notes.
create or replace function public.testing_clean_import_notes(p_notes text)
returns text language plpgsql immutable set search_path=public,pg_temp as $$
declare normalized text; cleaned text;
begin
  if p_notes is null then return null; end if;
  normalized:=replace(replace(p_notes,E'\r\n',E'\n'),E'\r',E'\n');
  if not exists(select 1 from regexp_split_to_table(normalized,E'\n') line
    where trim(line) ~* '^Source: Detailing Clients, row [0-9]+$') then return p_notes; end if;
  select coalesce(string_agg(line,E'\n' order by ord),'') into cleaned
    from regexp_split_to_table(normalized,E'\n') with ordinality as x(line,ord)
    where trim(line) !~* '^(Source: Detailing Clients, row [0-9]+|Source hm:.*|Source time taken:.*|Review:.*)$';
  return btrim(cleaned,E'\n\r');
end;
$$;

update public.booking set notes=public.testing_clean_import_notes(notes)
  where notes is distinct from public.testing_clean_import_notes(notes);
update public.testing_workspace_meta set
  payload=jsonb_set(payload,'{notes}',to_jsonb(public.testing_clean_import_notes(payload->>'notes'))),
  updated_at=now()
  where kind='booking' and jsonb_typeof(payload->'notes')='string'
    and payload->>'notes' is distinct from public.testing_clean_import_notes(payload->>'notes');
update public.testing_unlinked_bookings set
  payload=jsonb_set(payload,'{notes}',to_jsonb(public.testing_clean_import_notes(payload->>'notes')))
  where jsonb_typeof(payload->'notes')='string'
    and payload->>'notes' is distinct from public.testing_clean_import_notes(payload->>'notes');

create or replace function public.testing_clean_booking_notes_trigger()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  new.notes:=public.testing_clean_import_notes(new.notes);
  return new;
end;
$$;
drop trigger if exists testing_clean_import_notes on public.booking;
create trigger testing_clean_import_notes before insert or update of notes on public.booking
  for each row execute function public.testing_clean_booking_notes_trigger();
revoke all on function public.testing_clean_import_notes(text),public.testing_clean_booking_notes_trigger() from public,anon,authenticated;
grant execute on function public.testing_clean_import_notes(text),public.testing_clean_booking_notes_trigger() to service_role;
