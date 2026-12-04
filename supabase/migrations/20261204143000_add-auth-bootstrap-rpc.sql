-- One round trip for the server auth bootstrap: platform-admin flag and the
-- caller's accessible pagodas. Mirrors is_admin() and list_my_pagodas() exactly
-- (same predicates, same ordering) so tenant access does not widen.
begin;

create or replace function public.get_auth_bootstrap()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with caller as (select public.is_admin() as is_admin)
  select jsonb_build_object(
    'isAdmin', (select is_admin from caller),
    'pagodas', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', pagoda.id, 'slug', pagoda.slug, 'name', pagoda.name)
        order by pagoda.name, pagoda.id
      )
      from public.pagodas pagoda
      where (select is_admin from caller)
         or exists (
           select 1
           from public.pagoda_memberships membership
           where membership.pagoda_id = pagoda.id
             and membership.user_id = auth.uid()
         )
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.get_auth_bootstrap() from public, anon;
grant execute on function public.get_auth_bootstrap() to authenticated;

commit;
