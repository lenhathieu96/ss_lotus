-- Cancel a Cầu siêu (memorial) registration for a Hương linh on a ceremony date.
-- The registration row stays for history (status = cancelled); slot capacity is derived from
-- active registrations, so the seat is released automatically.
create or replace function public.cancel_memorial_registration(
  p_pagoda_id uuid, p_deceased_person_id uuid, p_ceremony_date date)
returns integer language plpgsql security definer set search_path = public as $$
declare cancelled_count integer;
begin
  perform public.require_pagoda_admin(p_pagoda_id);
  if p_ceremony_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    raise exception 'Past ceremonies cannot be cancelled';
  end if;
  with cancelled as (
    update public.registrations registration
       set status = 'cancelled'
      from public.prayer_profiles profile
     where registration.profile_id = profile.id
       and registration.pagoda_id = p_pagoda_id
       and profile.pagoda_id = p_pagoda_id
       and profile.type = 'memorial'
       and profile.deceased_person_id = p_deceased_person_id
       and registration.ceremony_date = p_ceremony_date
       and registration.status = 'active'
    returning registration.*
  ), audit as (
    insert into public.audit_events (pagoda_id, actor_id, action, entity_type, entity_id, after_state)
    select p_pagoda_id, auth.uid(), 'registration_cancelled', 'registration', cancelled.id, to_jsonb(cancelled)
      from cancelled
    returning 1
  )
  select count(*) into cancelled_count from cancelled;
  if cancelled_count = 0 then raise exception 'Registration not found'; end if;
  return cancelled_count;
end;
$$;

revoke all on function public.cancel_memorial_registration(uuid, uuid, date) from public, anon;
grant execute on function public.cancel_memorial_registration(uuid, uuid, date) to authenticated;
