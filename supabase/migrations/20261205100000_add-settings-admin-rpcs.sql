-- Settings administration: account locks, archivable pagodas and admin-only RPCs.
-- Apply only after a schema and data backup.
--
-- Access model after this migration:
--   * A locked account loses admin and pagoda access immediately (every read path
--     goes through is_admin() / has_pagoda_access()), even while its JWT is valid.
--   * An archived pagoda is invisible to non-admin members; administrators keep it.
--   * Only administrators can call the admin_* RPCs. Account locks and account audit
--     events are written by the account-admin Edge Function through service-role RPCs.
begin;

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------

alter table public.pagodas add column if not exists archived_at timestamptz;

create table if not exists public.account_locks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  locked_at timestamptz not null default now(),
  locked_by uuid references auth.users(id) on delete set null
);
alter table public.account_locks enable row level security;
revoke all on public.account_locks from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Access predicates
-- ---------------------------------------------------------------------------

create or replace function public.is_account_locked(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null
    and exists (select 1 from public.account_locks lock where lock.user_id = p_user_id);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (select 1 from public.admin_users where user_id = auth.uid())
    and not public.is_account_locked(auth.uid());
$$;

create or replace function public.has_pagoda_access(p_pagoda_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and not public.is_account_locked(auth.uid())
    and exists (select 1 from public.pagodas pagoda where pagoda.id = p_pagoda_id)
    and (
      public.is_admin()
      or (
        public.is_pagoda_member(p_pagoda_id)
        and exists (
          select 1 from public.pagodas pagoda
          where pagoda.id = p_pagoda_id and pagoda.archived_at is null
        )
      )
    );
$$;

-- Same ordering and shape as before; non-admins no longer receive archived
-- pagodas and locked users receive none.
create or replace function public.list_my_pagodas()
returns table(id uuid, slug text, name text)
language sql
stable
security definer
set search_path = public
as $$
  select pagoda.id, pagoda.slug, pagoda.name
  from public.pagodas pagoda
  where auth.uid() is not null
    and not public.is_account_locked(auth.uid())
    and (
      public.is_admin()
      or (
        pagoda.archived_at is null
        and exists (
          select 1
          from public.pagoda_memberships membership
          where membership.pagoda_id = pagoda.id
            and membership.user_id = auth.uid()
        )
      )
    )
  order by pagoda.name, pagoda.id;
$$;

create or replace function public.get_auth_bootstrap()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with caller as (
    select public.is_admin() as is_admin,
           public.is_account_locked(auth.uid()) as locked
  )
  select jsonb_build_object(
    'isAdmin', (select is_admin from caller),
    'locked', (select locked from caller),
    'pagodas', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', pagoda.id, 'slug', pagoda.slug, 'name', pagoda.name)
        order by pagoda.name, pagoda.id
      )
      from public.pagodas pagoda
      where not (select locked from caller)
        and (
          (select is_admin from caller)
          or (
            pagoda.archived_at is null
            and exists (
              select 1
              from public.pagoda_memberships membership
              where membership.pagoda_id = pagoda.id
                and membership.user_id = auth.uid()
            )
          )
        )
    ), '[]'::jsonb)
  );
$$;

-- The S3 lifecycle RPCs authorize a service-role actor by id; a locked admin
-- must not pass that check either.
create or replace function public.require_s3_lifecycle_actor(p_actor_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'S3 lifecycle operations require service role';
  end if;
  if p_actor_id is null
    or not exists (select 1 from public.admin_users a where a.user_id = p_actor_id)
    or exists (select 1 from public.account_locks l where l.user_id = p_actor_id) then
    raise exception 'Administrator access required';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin-only helpers (not callable by API roles)
-- ---------------------------------------------------------------------------

create or replace function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.write_settings_audit(
  p_actor_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_before jsonb,
  p_after jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_events (actor_id, action, entity_type, entity_id, before_state, after_state, scope)
  values (p_actor_id, p_action, p_entity_type, p_entity_id, p_before, p_after, 'global');
$$;

revoke all on function public.is_account_locked(uuid), public.require_admin(),
  public.write_settings_audit(uuid, text, text, uuid, jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pagoda management
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_pagodas()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', pagoda.id,
        'slug', pagoda.slug,
        'name', pagoda.name,
        'archivedAt', pagoda.archived_at,
        'memberCount', (
          select count(*) from public.pagoda_memberships membership
          where membership.pagoda_id = pagoda.id
        )
      )
      order by pagoda.name, pagoda.id
    )
    from public.pagodas pagoda
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_create_pagoda(p_slug text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  created public.pagodas;
begin
  perform public.require_admin();
  p_slug := lower(btrim(p_slug));
  p_name := btrim(p_name);
  if p_slug is null or p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'Invalid pagoda slug' using errcode = '22023';
  end if;
  if p_name is null or p_name = '' then
    raise exception 'Pagoda name is required' using errcode = '22023';
  end if;
  insert into public.pagodas (slug, name) values (p_slug, p_name) returning * into created;
  insert into public.pagoda_number_counters (pagoda_id, last_number) values (created.id, 0);
  perform public.write_settings_audit(auth.uid(), 'settings_pagoda_created', 'pagoda', created.id,
    null, jsonb_build_object('slug', created.slug, 'name', created.name));
  return jsonb_build_object('id', created.id, 'slug', created.slug, 'name', created.name,
    'archivedAt', created.archived_at, 'memberCount', 0);
end;
$$;

create or replace function public.admin_update_pagoda(p_pagoda_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  previous_name text;
begin
  perform public.require_admin();
  p_name := btrim(p_name);
  if p_name is null or p_name = '' then
    raise exception 'Pagoda name is required' using errcode = '22023';
  end if;
  select name into previous_name from public.pagodas where id = p_pagoda_id for update;
  if not found then
    raise exception 'Pagoda not found' using errcode = 'P0002';
  end if;
  update public.pagodas set name = p_name, updated_at = now() where id = p_pagoda_id;
  perform public.write_settings_audit(auth.uid(), 'settings_pagoda_renamed', 'pagoda', p_pagoda_id,
    jsonb_build_object('name', previous_name), jsonb_build_object('name', p_name));
end;
$$;

create or replace function public.admin_set_pagoda_archived(p_pagoda_id uuid, p_archived boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  was_archived boolean;
begin
  perform public.require_admin();
  if p_archived is null then
    raise exception 'Archived flag is required' using errcode = '22023';
  end if;
  select archived_at is not null into was_archived from public.pagodas where id = p_pagoda_id for update;
  if not found then
    raise exception 'Pagoda not found' using errcode = 'P0002';
  end if;
  update public.pagodas
  set archived_at = case when p_archived then coalesce(archived_at, now()) else null end,
      updated_at = now()
  where id = p_pagoda_id;
  perform public.write_settings_audit(auth.uid(),
    case when p_archived then 'settings_pagoda_archived' else 'settings_pagoda_restored' end,
    'pagoda', p_pagoda_id,
    jsonb_build_object('archived', was_archived), jsonb_build_object('archived', p_archived));
end;
$$;

-- ---------------------------------------------------------------------------
-- Account management
-- ---------------------------------------------------------------------------

-- Accounts are provisioned with a synthetic <username>@ss-lotus.local address.
-- Accounts created elsewhere (for example administrators) keep their real email.
create or replace function public.admin_list_accounts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'userId', account.id,
        'username', case
          when lower(account.email) like '%@ss-lotus.local' then split_part(account.email, '@', 1)
          else coalesce(account.email, account.id::text)
        end,
        'isAdmin', exists (select 1 from public.admin_users admin where admin.user_id = account.id),
        'isLocked', exists (select 1 from public.account_locks lock where lock.user_id = account.id),
        'pagodaIds', coalesce((
          select jsonb_agg(membership.pagoda_id order by membership.pagoda_id)
          from public.pagoda_memberships membership
          where membership.user_id = account.id
        ), '[]'::jsonb),
        'lastSignInAt', account.last_sign_in_at,
        'createdAt', account.created_at
      )
      order by lower(coalesce(account.email, '')), account.id
    )
    from auth.users account
  ), '[]'::jsonb);
end;
$$;

-- Replaces the full set of pagodas an account can open, atomically.
create or replace function public.admin_set_account_pagodas(p_user_id uuid, p_pagoda_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  wanted uuid[];
  previous uuid[];
begin
  perform public.require_admin();
  if not exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  select coalesce(array_agg(distinct pagoda_id order by pagoda_id), '{}')
  into wanted from unnest(coalesce(p_pagoda_ids, '{}')) as pagoda_id;
  if exists (
    select 1 from unnest(wanted) as pagoda_id
    where not exists (select 1 from public.pagodas pagoda where pagoda.id = pagoda_id)
  ) then
    raise exception 'Pagoda not found' using errcode = 'P0002';
  end if;
  select coalesce(array_agg(membership.pagoda_id order by membership.pagoda_id), '{}')
  into previous from public.pagoda_memberships membership where membership.user_id = p_user_id;
  delete from public.pagoda_memberships membership
  where membership.user_id = p_user_id and membership.pagoda_id <> all (wanted);
  insert into public.pagoda_memberships (pagoda_id, user_id)
  select pagoda_id, p_user_id from unnest(wanted) as pagoda_id
  on conflict do nothing;
  perform public.write_settings_audit(auth.uid(), 'settings_account_pagodas_set', 'account', p_user_id,
    jsonb_build_object('pagodaIds', to_jsonb(previous)), jsonb_build_object('pagodaIds', to_jsonb(wanted)));
end;
$$;

create or replace function public.admin_set_admin(p_user_id uuid, p_is_admin boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  was_admin boolean;
begin
  perform public.require_admin();
  if p_is_admin is null then
    raise exception 'Admin flag is required' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  -- Serialize concurrent grants/revocations so the last-admin check is reliable.
  lock table public.admin_users in share row exclusive mode;
  was_admin := exists (select 1 from public.admin_users admin where admin.user_id = p_user_id);
  if p_is_admin then
    insert into public.admin_users (user_id) values (p_user_id) on conflict do nothing;
  else
    if p_user_id = auth.uid() then
      raise exception 'Cannot revoke your own administrator access' using errcode = '23514';
    end if;
    if was_admin and (select count(*) from public.admin_users) <= 1 then
      raise exception 'Cannot revoke the last administrator' using errcode = '23514';
    end if;
    delete from public.admin_users admin where admin.user_id = p_user_id;
  end if;
  perform public.write_settings_audit(auth.uid(),
    case when p_is_admin then 'settings_admin_granted' else 'settings_admin_revoked' end,
    'account', p_user_id,
    jsonb_build_object('isAdmin', was_admin), jsonb_build_object('isAdmin', p_is_admin));
end;
$$;

-- ---------------------------------------------------------------------------
-- Service-role RPCs used by the account-admin Edge Function
-- ---------------------------------------------------------------------------

create or replace function public.require_account_admin_actor(p_actor_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Account administration requires service role' using errcode = '42501';
  end if;
  if p_actor_id is null
    or not exists (select 1 from public.admin_users admin where admin.user_id = p_actor_id)
    or public.is_account_locked(p_actor_id) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
end;
$$;

-- Locks or unlocks an account and records the change in one transaction.
create or replace function public.account_set_locked(p_actor_id uuid, p_user_id uuid, p_locked boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  was_locked boolean;
begin
  perform public.require_account_admin_actor(p_actor_id);
  if p_locked is null then
    raise exception 'Locked flag is required' using errcode = '22023';
  end if;
  if p_actor_id = p_user_id then
    raise exception 'Cannot lock your own account' using errcode = '23514';
  end if;
  if not exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  was_locked := public.is_account_locked(p_user_id);
  if p_locked then
    insert into public.account_locks (user_id, locked_by) values (p_user_id, p_actor_id)
    on conflict (user_id) do nothing;
  else
    delete from public.account_locks lock where lock.user_id = p_user_id;
  end if;
  perform public.write_settings_audit(p_actor_id,
    case when p_locked then 'settings_account_locked' else 'settings_account_unlocked' end,
    'account', p_user_id,
    jsonb_build_object('locked', was_locked), jsonb_build_object('locked', p_locked));
end;
$$;

-- Records provisioning events. Passwords are never part of the payload.
create or replace function public.account_record_event(p_actor_id uuid, p_action text, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_account_admin_actor(p_actor_id);
  if p_action not in ('settings_account_created', 'settings_account_password_reset') then
    raise exception 'Unsupported account event' using errcode = '22023';
  end if;
  perform public.write_settings_audit(p_actor_id, p_action, 'account', p_user_id, null, null);
end;
$$;

revoke all on function public.require_account_admin_actor(uuid), public.account_set_locked(uuid, uuid, boolean),
  public.account_record_event(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.account_set_locked(uuid, uuid, boolean),
  public.account_record_event(uuid, text, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Grants for the admin-only RPCs
-- ---------------------------------------------------------------------------

revoke all on function
  public.admin_list_pagodas(), public.admin_create_pagoda(text, text),
  public.admin_update_pagoda(uuid, text), public.admin_set_pagoda_archived(uuid, boolean),
  public.admin_list_accounts(), public.admin_set_account_pagodas(uuid, uuid[]),
  public.admin_set_admin(uuid, boolean)
from public, anon;
grant execute on function
  public.admin_list_pagodas(), public.admin_create_pagoda(text, text),
  public.admin_update_pagoda(uuid, text), public.admin_set_pagoda_archived(uuid, boolean),
  public.admin_list_accounts(), public.admin_set_account_pagodas(uuid, uuid[]),
  public.admin_set_admin(uuid, boolean)
to authenticated;

revoke all on function public.get_auth_bootstrap(), public.list_my_pagodas() from public, anon;
grant execute on function public.get_auth_bootstrap(), public.list_my_pagodas() to authenticated;

commit;
