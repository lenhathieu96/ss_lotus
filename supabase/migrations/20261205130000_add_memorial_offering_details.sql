-- Attach the offering details to the ceremony registration, so each history
-- entry retains the information printed for that specific registration.
alter table public.registrations add column offering jsonb;

-- The four-argument RPC remains callable by older clients. The separate
-- five-argument overload avoids ambiguity for the existing SQL callers.
create function public.create_memorial_registration(
  p_pagoda_id uuid, p_deceased_person_id uuid, p_ceremony_date date,
  p_period public.ceremony_period, p_offering jsonb
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_profile_id uuid;
  normalized_offering jsonb;
  previous_registration jsonb;
  updated_registration jsonb;
begin
  perform public.require_pagoda_access(p_pagoda_id);
  if p_offering is not null then
    if jsonb_typeof(p_offering) <> 'object'
      or coalesce(p_offering->>'relation', '') not in ('registrant', 'father', 'mother')
      or jsonb_typeof(p_offering->'name') is distinct from 'string'
      or nullif(btrim(p_offering->>'name'), '') is null
      or (p_offering ? 'address' and jsonb_typeof(p_offering->'address') not in ('string', 'null'))
    then
      raise exception 'Invalid offering details';
    end if;
    normalized_offering := jsonb_build_object(
      'relation', p_offering->>'relation',
      'name', btrim(p_offering->>'name'),
      'address', coalesce(btrim(p_offering->>'address'), '')
    );
  end if;
  v_profile_id := public.create_memorial_registration(p_pagoda_id, p_deceased_person_id, p_ceremony_date, p_period);
  if normalized_offering is not null then
    select to_jsonb(registration) into previous_registration
    from public.registrations registration
    where registration.pagoda_id = p_pagoda_id and registration.profile_id = v_profile_id
      and registration.ceremony_date = p_ceremony_date and registration.period = p_period
      and registration.offering is distinct from normalized_offering;
    if previous_registration is not null then
      update public.registrations registration
      set offering = normalized_offering
      where registration.id = (previous_registration->>'id')::uuid
      returning to_jsonb(registration) into updated_registration;
      insert into public.audit_events (pagoda_id, scope, actor_id, action, entity_type, entity_id, before_state, after_state)
      values (p_pagoda_id, 'pagoda', auth.uid(), 'registration_offering_updated', 'registration',
        (previous_registration->>'id')::uuid, previous_registration, updated_registration);
    end if;
  end if;
  return v_profile_id;
end;
$$;

revoke all on function public.create_memorial_registration(uuid, uuid, date, public.ceremony_period, jsonb) from public, anon;
grant execute on function public.create_memorial_registration(uuid, uuid, date, public.ceremony_period, jsonb) to authenticated;

create or replace function public.list_deceased_people(p_pagoda_id uuid)
returns table(id uuid, code text, full_name text, dharma_name text, death_lunar_day smallint,
  death_lunar_month smallint, death_lunar_is_leap boolean, recorded_by text,
  household_reference text, family_reference text, prayer_history jsonb)
language sql stable security definer set search_path = public as $$
  select deceased.id, deceased.code, deceased.full_name, deceased.dharma_name,
    deceased.death_lunar_day, deceased.death_lunar_month, deceased.death_lunar_is_leap, deceased.recorded_by,
    coalesce(deceased.household_reference::text, household.business_number::text),
    coalesce(deceased.family_reference::text, family.business_number::text),
    coalesce((select jsonb_agg(jsonb_build_object('date', registration.ceremony_date, 'period', registration.period, 'offering', registration.offering) order by registration.ceremony_date desc)
      from public.prayer_profiles profile join public.registrations registration on registration.profile_id = profile.id
      where profile.pagoda_id = p_pagoda_id and profile.deceased_person_id = deceased.id and registration.status = 'active'), '[]'::jsonb)
  from public.deceased_people deceased
  left join public.families family on family.pagoda_id = deceased.pagoda_id and family.id = deceased.family_id
  left join public.households household on household.pagoda_id = family.pagoda_id and household.id = family.household_id
  where public.has_pagoda_access(p_pagoda_id) and deceased.pagoda_id = p_pagoda_id
  order by deceased.code;
$$;

create or replace function public.household_workspace_json(p_pagoda_id uuid, p_household_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  select jsonb_build_object(
    'id', h.id, 'businessNumber', h.business_number, 'legacyNumber', h.legacy_number,
    'revision', h.workspace_revision,
    'headMember', (
      select jsonb_build_object('id', m.id, 'fullName', m.full_name, 'dharmaName', m.dharma_name)
      from public.families f join public.members m on m.pagoda_id = f.pagoda_id and m.family_id = f.id
      where f.pagoda_id = p_pagoda_id and f.household_id = h.id and f.merged_into_family_id is null and m.archived_at is null
      order by f.position, f.id, m.position, m.id limit 1
    ),
    'wellbeingBooking', (
      select jsonb_build_object('slotId', r.ceremony_year::text || ':' || r.ceremony_date::text || ':' || r.period::text,
        'solarDate', r.ceremony_date, 'period', r.period, 'lunarYear', r.ceremony_year)
      from public.prayer_profiles pp join public.registrations r on r.pagoda_id = pp.pagoda_id and r.profile_id = pp.id
      where pp.pagoda_id = p_pagoda_id and pp.household_id = h.id and pp.type = 'wellbeing' and r.status = 'active'
      order by r.ceremony_year desc limit 1
    ),
    'families', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'businessNumber', f.business_number, 'address', f.address,
        'members', coalesce((select jsonb_agg(jsonb_build_object(
          'id', m.id, 'fullName', m.full_name, 'dharmaName', m.dharma_name, 'yearOfBirth', m.year_of_birth,
          'prayerHistory', coalesce((select jsonb_agg(jsonb_build_object('date', r.ceremony_date, 'period', r.period) order by r.ceremony_date desc)
            from public.registration_people_snapshots s join public.registrations r on r.id = s.registration_id
            where s.member_id = m.id and r.status = 'active'), '[]'::jsonb)
        ) order by m.position, m.id) from public.members m where m.pagoda_id = p_pagoda_id and m.family_id = f.id and m.archived_at is null), '[]'::jsonb),
        'deceasedPeople', coalesce((select jsonb_agg(jsonb_build_object(
          'id', d.id, 'code', d.code, 'fullName', d.full_name, 'dharmaName', d.dharma_name,
          'dateOfDeath', jsonb_build_object('day', d.death_lunar_day, 'month', d.death_lunar_month, 'isLeap', d.death_lunar_is_leap),
          'prayerHistory', coalesce((select jsonb_agg(jsonb_build_object('date', r.ceremony_date, 'period', r.period, 'offering', r.offering) order by r.ceremony_date desc)
            from public.prayer_profiles pp join public.registrations r on r.profile_id = pp.id
            where pp.deceased_person_id = d.id and r.status = 'active'), '[]'::jsonb)
        ) order by d.code) from public.deceased_people d where d.pagoda_id = p_pagoda_id and d.family_id = f.id), '[]'::jsonb)
      ) order by f.position, f.id)
      from public.families f where f.pagoda_id = p_pagoda_id and f.household_id = h.id and f.merged_into_family_id is null
    ), '[]'::jsonb)
  ) into result
  from public.households h where h.pagoda_id = p_pagoda_id and h.id = p_household_id;
  if result is null then perform public.raise_household_error('CROSS_PAGODA_OR_NOT_FOUND'); end if;
  return result;
end;
$$;

create or replace function public.get_household_workspace(p_pagoda_id uuid, p_household_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  perform public.require_pagoda_access(p_pagoda_id);
  select jsonb_build_object(
    'id', household.id, 'businessNumber', household.business_number, 'legacyNumber', household.legacy_number,
    'families', coalesce((select jsonb_agg(jsonb_build_object(
      'id', family.id, 'businessNumber', family.business_number, 'address', family.address,
      'members', coalesce((select jsonb_agg(jsonb_build_object(
        'id', member.id, 'fullName', member.full_name, 'dharmaName', member.dharma_name, 'yearOfBirth', member.year_of_birth,
        'prayerHistory', coalesce((select jsonb_agg(jsonb_build_object('date', registration.ceremony_date, 'period', registration.period) order by registration.ceremony_date desc)
          from public.prayer_people person join public.prayer_profiles profile on profile.id = person.profile_id
          join public.registrations registration on registration.profile_id = profile.id
          where person.pagoda_id = p_pagoda_id and person.member_id = member.id and registration.status = 'active'), '[]'::jsonb)
      ) order by member.position) from public.members member where member.pagoda_id = p_pagoda_id and member.family_id = family.id), '[]'::jsonb),
      'deceasedPeople', coalesce((select jsonb_agg(jsonb_build_object(
        'id', deceased.id, 'code', deceased.code, 'fullName', deceased.full_name, 'dharmaName', deceased.dharma_name,
        'dateOfDeath', jsonb_build_object('day', deceased.death_lunar_day, 'month', deceased.death_lunar_month, 'isLeap', deceased.death_lunar_is_leap),
        'prayerHistory', coalesce((select jsonb_agg(jsonb_build_object('date', registration.ceremony_date, 'period', registration.period, 'offering', registration.offering) order by registration.ceremony_date desc)
          from public.prayer_profiles profile join public.registrations registration on registration.profile_id = profile.id
          where profile.pagoda_id = p_pagoda_id and profile.deceased_person_id = deceased.id and registration.status = 'active'), '[]'::jsonb)
      ) order by deceased.code) from public.deceased_people deceased where deceased.pagoda_id = p_pagoda_id and deceased.family_id = family.id), '[]'::jsonb)
    ) order by family.position) from public.families family where family.pagoda_id = p_pagoda_id and family.household_id = household.id), '[]'::jsonb)
  ) into result
  from public.households household where household.id = p_household_id and household.pagoda_id = p_pagoda_id;
  if result is null then raise exception 'Household not found'; end if;
  return result;
end;
$$;
