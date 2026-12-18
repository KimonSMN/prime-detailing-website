-- Named coating products can be reused with a longevity in months.
alter table public.testing_vehicle_coatings add column if not exists product_name text
  check (product_name is null or length(trim(product_name)) between 1 and 100);
create table public.testing_coating_presets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  longevity_months integer not null check (longevity_months between 1 and 1200),
  updated_at timestamptz not null default now()
);
create unique index testing_coating_presets_name_idx on public.testing_coating_presets(lower(trim(name)));
alter table public.testing_coating_presets enable row level security;
revoke all on public.testing_coating_presets from public,anon,authenticated;
grant all on public.testing_coating_presets to service_role;

alter function public.testing_change_vehicle_coating(jsonb) rename to testing_change_vehicle_coating_with_longevity;
create function public.testing_change_vehicle_coating(p_action jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
begin
  perform public.testing_change_vehicle_coating_with_longevity(p_action);
  if p_action->>'action' in ('create','update') and p_action ? 'productName' then
    update public.testing_vehicle_coatings set product_name=nullif(trim(p_action->>'productName'),'')
      where id=(p_action->>'id')::uuid;
  end if;
end;
$$;

alter function public.testing_apply_visit_coatings(jsonb) rename to testing_apply_visit_coatings_with_longevity;
create function public.testing_apply_visit_coatings(p_changes jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare ch jsonb; v jsonb; entry record;
begin
  perform pg_advisory_xact_lock(731849205);
  perform public.testing_apply_visit_coatings_with_longevity(p_changes);
  for ch in select * from jsonb_array_elements(p_changes) loop
    v:=ch->'value';
    if ch->>'kind'='booking' and ch->>'op' in ('create','update') and jsonb_typeof(v->'coatingLongevity')='object' then
      for entry in select key,value from jsonb_each(v->'coatingLongevity') loop
        if entry.value ? 'productName' then
          update public.testing_vehicle_coatings set product_name=nullif(trim(entry.value->>'productName'),'')
            where source_booking_id=(ch->>'id')::uuid and lower(coating_type)=lower(entry.key);
        end if;
      end loop;
    end if;
  end loop;
end;
$$;
revoke all on function public.testing_change_vehicle_coating(jsonb),public.testing_change_vehicle_coating_with_longevity(jsonb),
  public.testing_apply_visit_coatings(jsonb),public.testing_apply_visit_coatings_with_longevity(jsonb) from public,anon,authenticated;
grant execute on function public.testing_change_vehicle_coating(jsonb),public.testing_change_vehicle_coating_with_longevity(jsonb),
  public.testing_apply_visit_coatings(jsonb),public.testing_apply_visit_coatings_with_longevity(jsonb) to service_role;
