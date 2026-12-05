begin;

select plan(62);

-- Fixtures -------------------------------------------------------------------
-- admin_a / admin_b: administrators. member_m: regular account in pagoda_one.
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'admin-a@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'admin-b@example.test'),
  ('c0000000-0000-4000-8000-00000000000c', 'member-m@ss-lotus.local');
insert into public.admin_users (user_id) values
  ('a0000000-0000-4000-8000-00000000000a'),
  ('b0000000-0000-4000-8000-00000000000b');
insert into public.pagodas (id, slug, name) values
  ('d0000000-0000-4000-8000-000000000001', 'pagoda-one', 'Chùa Một'),
  ('d0000000-0000-4000-8000-000000000002', 'pagoda-two', 'Chùa Hai');
insert into public.pagoda_number_counters (pagoda_id, last_number) values
  ('d0000000-0000-4000-8000-000000000001', 0),
  ('d0000000-0000-4000-8000-000000000002', 0);
insert into public.pagoda_memberships (pagoda_id, user_id) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c');
insert into public.households (pagoda_id, business_number) values
  ('d0000000-0000-4000-8000-000000000001', 1),
  ('d0000000-0000-4000-8000-000000000002', 1);

-- Acts as a signed-in user (or the service role when p_role = 'service_role').
create function pg_temp.act_as(p_user uuid, p_role text default 'authenticated')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  perform set_config('request.jwt.claim.role', p_role, true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', p_role)::text, true);
  execute format('set local role %I', p_role);
end;
$$;
grant execute on function pg_temp.act_as(uuid, text) to public;

-- Reads a single value with owner rights so checks do not depend on table grants.
create function pg_temp.scalar(p_query text)
returns text language plpgsql security definer as $$
declare result text;
begin
  execute p_query into result;
  return result;
end;
$$;
grant execute on function pg_temp.scalar(text) to public;

-- Privileges -----------------------------------------------------------------
select ok(to_regclass('public.account_locks') is not null, 'account locks table exists');
select ok(not has_table_privilege('authenticated', 'public.account_locks', 'select'), 'browser users cannot read account locks');
select ok(not has_table_privilege('authenticated', 'public.account_locks', 'insert'), 'browser users cannot write account locks');
select ok(not has_table_privilege('anon', 'public.account_locks', 'select'), 'anonymous users cannot read account locks');

select ok(not has_function_privilege('anon', 'public.admin_list_accounts()', 'execute'), 'anonymous users cannot list accounts');
select ok(not has_function_privilege('anon', 'public.admin_create_pagoda(text,text)', 'execute'), 'anonymous users cannot create pagodas');
select ok(has_function_privilege('authenticated', 'public.admin_list_accounts()', 'execute'), 'authenticated callers reach the admin check in admin_list_accounts');
select ok(has_function_privilege('authenticated', 'public.admin_set_account_pagodas(uuid,uuid[])', 'execute'), 'authenticated callers reach the admin check in admin_set_account_pagodas');
select ok(not has_function_privilege('authenticated', 'public.account_set_locked(uuid,uuid,boolean)', 'execute'), 'browser users cannot lock accounts directly');
select ok(not has_function_privilege('authenticated', 'public.account_record_event(uuid,text,uuid)', 'execute'), 'browser users cannot write account audit events');
select ok(not has_function_privilege('authenticated', 'public.write_settings_audit(uuid,text,text,uuid,jsonb,jsonb)', 'execute'), 'browser users cannot write settings audit rows');
select ok(not has_function_privilege('authenticated', 'public.require_admin()', 'execute'), 'the admin guard is internal');
select ok(has_function_privilege('service_role', 'public.account_set_locked(uuid,uuid,boolean)', 'execute'), 'service role can lock accounts');
select ok(has_function_privilege('service_role', 'public.account_record_event(uuid,text,uuid)', 'execute'), 'service role can record account events');

-- A regular account cannot administer anything -------------------------------
select pg_temp.act_as('c0000000-0000-4000-8000-00000000000c');
select throws_ok($$select public.admin_list_accounts()$$, '42501', null, 'regular accounts cannot list accounts');
select throws_ok($$select public.admin_list_pagodas()$$, '42501', null, 'regular accounts cannot list all pagodas');
select throws_ok($$select public.admin_create_pagoda('x-pagoda', 'X')$$, '42501', null, 'regular accounts cannot create pagodas');
select throws_ok($$select public.admin_set_account_pagodas('c0000000-0000-4000-8000-00000000000c', array['d0000000-0000-4000-8000-000000000002']::uuid[])$$, '42501', null, 'regular accounts cannot assign themselves a pagoda');
select throws_ok($$select public.admin_set_admin('c0000000-0000-4000-8000-00000000000c', true)$$, '42501', null, 'regular accounts cannot grant themselves admin');
select is((select count(*)::int from public.households), 1, 'a member reads households of an assigned pagoda');
select is((select (public.get_auth_bootstrap()->'pagodas'->0->>'slug')), 'pagoda-one', 'a member bootstraps only the assigned pagoda');
reset role;

-- Administrators manage pagodas ----------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a');
select lives_ok($$select public.admin_create_pagoda('Pagoda-New', '  Chùa Mới  ')$$, 'admin creates a pagoda');
select is(pg_temp.scalar($$select name from public.pagodas where slug = 'pagoda-new'$$), 'Chùa Mới', 'pagoda slug is normalized and name is trimmed');
select ok(pg_temp.scalar($$select exists (select 1 from public.pagoda_number_counters c join public.pagodas p on p.id = c.pagoda_id where p.slug = 'pagoda-new')$$)::boolean, 'a new pagoda receives its household-number counter');
select throws_ok($$select public.admin_create_pagoda('pagoda-new', 'Trùng')$$, '23505', null, 'duplicate pagoda slugs are rejected');
select throws_ok($$select public.admin_create_pagoda('Bad Slug!', 'X')$$, '22023', null, 'invalid pagoda slugs are rejected');
select throws_ok($$select public.admin_create_pagoda('ok-slug', '   ')$$, '22023', null, 'blank pagoda names are rejected');
select lives_ok($$select public.admin_update_pagoda('d0000000-0000-4000-8000-000000000002', 'Chùa Hai Mới')$$, 'admin renames a pagoda');
select throws_ok($$select public.admin_update_pagoda('00000000-0000-4000-8000-0000000000ff', 'X')$$, 'P0002', null, 'renaming a missing pagoda fails');
select is((select jsonb_array_length(public.admin_list_pagodas()))::text, pg_temp.scalar($$select count(*) from public.pagodas$$), 'admin lists every pagoda, including archived ones');

-- Account listing and pagoda assignment --------------------------------------
select is((select (a->>'username') from jsonb_array_elements(public.admin_list_accounts()) a where a->>'userId' = 'c0000000-0000-4000-8000-00000000000c'), 'member-m', 'provisioned accounts show their username, not the synthetic email');
select is((select (a->>'username') from jsonb_array_elements(public.admin_list_accounts()) a where a->>'userId' = 'a0000000-0000-4000-8000-00000000000a'), 'admin-a@example.test', 'accounts with a real email keep it');
select lives_ok($$select public.admin_set_account_pagodas('c0000000-0000-4000-8000-00000000000c', array['d0000000-0000-4000-8000-000000000002']::uuid[])$$, 'admin replaces the pagodas of an account');
select is(pg_temp.scalar($$select count(*) from public.pagoda_memberships where user_id = 'c0000000-0000-4000-8000-00000000000c' and pagoda_id = 'd0000000-0000-4000-8000-000000000002'$$), '1', 'the new pagoda is assigned');
select is(pg_temp.scalar($$select count(*) from public.pagoda_memberships where user_id = 'c0000000-0000-4000-8000-00000000000c' and pagoda_id = 'd0000000-0000-4000-8000-000000000001'$$), '0', 'the previous pagoda is removed');
select throws_ok($$select public.admin_set_account_pagodas('c0000000-0000-4000-8000-00000000000c', array['00000000-0000-4000-8000-0000000000ff']::uuid[])$$, 'P0002', null, 'assigning a missing pagoda fails');
select is(pg_temp.scalar($$select count(*) from public.pagoda_memberships where user_id = 'c0000000-0000-4000-8000-00000000000c'$$), '1', 'a failed assignment leaves the previous set untouched');
reset role;

-- Archived pagodas disappear for members but not for administrators ------------
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a');
select lives_ok($$select public.admin_set_pagoda_archived('d0000000-0000-4000-8000-000000000002', true)$$, 'admin archives a pagoda');
select ok(public.has_pagoda_access('d0000000-0000-4000-8000-000000000002'), 'admin keeps access to an archived pagoda');
reset role;
select pg_temp.act_as('c0000000-0000-4000-8000-00000000000c');
select ok(not public.has_pagoda_access('d0000000-0000-4000-8000-000000000002'), 'member loses access to an archived pagoda');
select is((select count(*)::int from public.list_my_pagodas()), 0, 'archived pagodas are not listed for members');
reset role;

-- Admin grants and the self-revocation guard ---------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a');
select throws_ok($$select public.admin_set_admin('a0000000-0000-4000-8000-00000000000a', false)$$, '23514', null, 'an admin cannot revoke their own access');
select lives_ok($$select public.admin_set_admin('c0000000-0000-4000-8000-00000000000c', true)$$, 'admin grants administrator access');
select lives_ok($$select public.admin_set_admin('c0000000-0000-4000-8000-00000000000c', false)$$, 'admin revokes administrator access from another account');
reset role;

-- Locking cuts access immediately --------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a', 'service_role');
select throws_ok($$select public.account_set_locked('c0000000-0000-4000-8000-00000000000c', 'b0000000-0000-4000-8000-00000000000b', true)$$, '42501', null, 'a non-admin actor cannot lock accounts');
select throws_ok($$select public.account_set_locked('a0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a', true)$$, '23514', null, 'an admin cannot lock their own account');
select lives_ok($$select public.account_set_locked('a0000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000c', true)$$, 'service role locks an account for an admin actor');
reset role;
-- Restore the assignment that was archived above so access is decided by the lock.
update public.pagodas set archived_at = null where id = 'd0000000-0000-4000-8000-000000000002';
select pg_temp.act_as('c0000000-0000-4000-8000-00000000000c');
select ok(not public.has_pagoda_access('d0000000-0000-4000-8000-000000000002'), 'a locked account has no pagoda access despite a valid session');
select is((select count(*)::int from public.households), 0, 'a locked account reads no household rows');
select is((public.get_auth_bootstrap()->>'locked')::boolean, true, 'the bootstrap reports a locked account');
reset role;
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a', 'service_role');
select lives_ok($$select public.account_set_locked('a0000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000c', false)$$, 'service role unlocks the account');
reset role;
select pg_temp.act_as('c0000000-0000-4000-8000-00000000000c');
select ok(public.has_pagoda_access('d0000000-0000-4000-8000-000000000002'), 'an unlocked account regains access');
select is((select count(*)::int from public.households), 1, 'an unlocked account reads its pagoda households again');
reset role;

-- A locked administrator loses admin powers everywhere ------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a', 'service_role');
select lives_ok($$select public.account_set_locked('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b', true)$$, 'admin locks another admin');
select throws_ok($$select public.require_s3_lifecycle_actor('b0000000-0000-4000-8000-00000000000b')$$, 'P0001', null, 'a locked admin fails the library lifecycle actor check');
reset role;
select pg_temp.act_as('b0000000-0000-4000-8000-00000000000b');
select ok(not public.is_admin(), 'a locked administrator is no longer an admin');
select throws_ok($$select public.admin_list_accounts()$$, '42501', null, 'a locked administrator cannot call admin RPCs');
reset role;

-- Audit trail ----------------------------------------------------------------
select pg_temp.act_as('a0000000-0000-4000-8000-00000000000a', 'service_role');
select lives_ok($$select public.account_record_event('a0000000-0000-4000-8000-00000000000a', 'settings_account_created', 'c0000000-0000-4000-8000-00000000000c')$$, 'service role records an account event');
select throws_ok($$select public.account_record_event('a0000000-0000-4000-8000-00000000000a', 'settings_anything_else', 'c0000000-0000-4000-8000-00000000000c')$$, '22023', null, 'only known account events can be recorded');
reset role;
select ok(not exists (select 1 from public.audit_events where action like 'settings\_%' and (scope <> 'global' or pagoda_id is not null)), 'settings audit rows are global');
select ok((select count(distinct action) from public.audit_events where action like 'settings\_%') >= 9, 'every settings operation writes an audit row');
select ok(not exists (select 1 from public.audit_events where action like 'settings\_account\_%' and (coalesce(before_state::text, '') || coalesce(after_state::text, '')) ilike '%password%'), 'account audit rows never carry passwords');

select * from finish();
rollback;
