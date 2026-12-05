-- The pagoda-scoped import function compared the lunar day/month with '^\\d{1,2}$'.
-- With standard_conforming_strings on, that regex matches a literal backslash followed by "d",
-- so every import failed with "Lunar death date must include day, month, and isLeap".
-- Restore the intended digit patterns; behavior is otherwise unchanged.
create or replace function public.import_deceased_people(p_pagoda_id uuid, p_people jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare person jsonb; death_date jsonb; imported_count integer := 0; household_ref text; family_ref text;
begin
  perform public.require_pagoda_access(p_pagoda_id);
  if jsonb_typeof(p_people) <> 'array' or jsonb_array_length(p_people) = 0 then raise exception 'At least one deceased person is required'; end if;
  for person in select value from jsonb_array_elements(p_people) loop
    death_date := person->'dateOfDeath';
    if jsonb_typeof(death_date) <> 'object' or death_date ? 'year'
      or not coalesce((death_date->>'day') ~ '^\d{1,2}$', false)
      or not coalesce((death_date->>'month') ~ '^\d{1,2}$', false)
      or jsonb_typeof(death_date->'isLeap') <> 'boolean' then
      raise exception 'Lunar death date must include day, month, and isLeap';
    end if;
    household_ref := nullif(btrim(person->>'householdReference'), '');
    family_ref := nullif(btrim(person->>'familyReference'), '');
    if (household_ref is null) <> (family_ref is null) then raise exception 'Household and family references must be provided together'; end if;
    if (household_ref is not null and household_ref !~ '^\d{1,4}$') or (family_ref is not null and family_ref !~ '^\d{1,4}$') then
      raise exception 'Household and family references must be 1–4 digit business numbers';
    end if;
    perform public.create_deceased_person(p_pagoda_id, person->>'code', person->>'fullName', person->>'dharmaName',
      (death_date->>'day')::smallint, (death_date->>'month')::smallint, (death_date->>'isLeap')::boolean,
      person->>'createdBy', case when household_ref is null then null else household_ref::integer end,
      case when family_ref is null then null else family_ref::integer end);
    imported_count := imported_count + 1;
  end loop;
  return imported_count;
end;
$$;
