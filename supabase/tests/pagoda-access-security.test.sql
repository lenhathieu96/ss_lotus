begin;

select plan(39);

select has_table('public', 'pagodas', 'Pagodas are the tenant records');
select has_table('public', 'pagoda_memberships', 'Memberships assign users to pagodas');
select has_table('public', 'pagoda_number_counters', 'Each pagoda has its own household-number counter');
select hasnt_column('public', 'pagoda_memberships', 'role', 'Memberships have no business-access role');
select has_function('public', 'is_pagoda_member', array['uuid'], 'Literal membership predicate exists');
select has_function('public', 'has_pagoda_access', array['uuid'], 'Canonical access predicate exists');
select has_function('public', 'list_my_pagodas', array[]::text[], 'Authorized pagoda listing exists');
select col_is_null('public', 'audit_events', 'pagoda_id', 'Global audit records may omit pagoda_id');
select col_not_null('public', 'audit_events', 'scope', 'Every audit record has an explicit scope');
select has_check('public', 'audit_events', 'Audit scope constrains pagoda and global records');
select has_function('public', 'require_legacy_pagoda_admin', array[]::text[], 'Legacy compatibility guard exists');
select has_function('public', 'search_households', array['text'], 'Legacy household search remains available during frontend promotion');
select has_function('public', 'create_household', array['integer', 'jsonb'], 'Legacy household creation remains available during frontend promotion');
select has_function('public', 'get_household_workspace', array['uuid'], 'Legacy household workspace remains available during frontend promotion');
select has_function('public', 'create_deceased_person', array['text', 'text', 'text', 'smallint', 'smallint', 'boolean', 'text', 'integer', 'integer'], 'Legacy deceased-person creation remains available during frontend promotion');
select has_function('public', 'list_deceased_people', array[]::text[], 'Legacy deceased-person listing remains available during frontend promotion');
select has_function('public', 'import_deceased_people', array['jsonb'], 'Legacy deceased-person import remains available during frontend promotion');
select has_function('public', 'update_deceased_person_association', array['uuid', 'integer', 'integer'], 'Legacy deceased-person association update remains available during frontend promotion');
select has_function('public', 'reserve_registration', array['uuid', 'date', 'ceremony_period', 'smallint'], 'Legacy registration reservation remains available during frontend promotion');
select has_function('public', 'create_household_wellbeing_registration', array['uuid', 'uuid[]', 'date', 'ceremony_period'], 'Legacy wellbeing registration remains available during frontend promotion');
select has_function('public', 'create_memorial_registration', array['uuid', 'date', 'ceremony_period'], 'Legacy memorial registration remains available during frontend promotion');


-- Offering details belong to one registration and remain tenant-scoped.
insert into auth.users (id, email) values
  ('a1000000-0000-4000-8000-000000000001', 'offering-member@example.test');
insert into public.pagodas (id, slug, name) values
  ('b1000000-0000-4000-8000-000000000001', 'offering-test-one', 'Test Pagoda'),
  ('b1000000-0000-4000-8000-000000000002', 'offering-test-two', 'Other Pagoda');
insert into public.pagoda_memberships (pagoda_id, user_id) values
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001');
insert into public.households (id, pagoda_id, business_number) values
  ('c1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 101);
insert into public.families (id, household_id, pagoda_id, business_number, address, position) values
  ('d1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 101, 'Test address', 0);
insert into public.deceased_people (id, pagoda_id, code, full_name, recorded_by, created_by_user_id, family_id, death_lunar_day, death_lunar_month) values
  ('e1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'OFFERING-ONE', 'PERSON ONE', 'MEMBER', 'a1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 1, 1),
  ('e1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'OFFERING-TWO', 'PERSON TWO', 'MEMBER', 'a1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 1, 1);

select has_function('public', 'create_memorial_registration', array['uuid','uuid','date','ceremony_period'], 'Existing pagoda memorial registration RPC remains available');
select has_function('public', 'create_memorial_registration', array['uuid','uuid','date','ceremony_period','jsonb'], 'Offering-aware memorial registration RPC is available');
select ok(not has_function_privilege('anon', 'public.create_memorial_registration(uuid,uuid,date,ceremony_period,jsonb)', 'execute'), 'Anonymous callers cannot register offering details');

create function pg_temp.offering_audit_count() returns bigint
language sql security definer set search_path = '' as $$
  select count(*) from public.audit_events
  where pagoda_id = 'b1000000-0000-4000-8000-000000000001'
    and action = 'registration_offering_updated';
$$;
create function pg_temp.offering_audit_name() returns text
language sql security definer set search_path = '' as $$
  select after_state->'offering'->>'name' from public.audit_events
  where pagoda_id = 'b1000000-0000-4000-8000-000000000001'
    and action = 'registration_offering_updated' order by id desc limit 1;
$$;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select lives_ok($test$
  select public.create_memorial_registration(
    'b1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001',
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'evening',
    '{"relation":"father","name":"Example Father","address":"Example Address"}'::jsonb)
$test$, 'A pagoda member creates a memorial registration with offering details');
select is(
  (select prayer_history->0->'offering'->>'name' from public.list_deceased_people('b1000000-0000-4000-8000-000000000001') where code = 'OFFERING-ONE'),
  'Example Father', 'Catalog history returns the offering name');
select is(
  public.get_household_workspace_v2('b1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001')->'families'->0->'deceasedPeople'->0->'prayerHistory'->0->'offering'->>'address',
  'Example Address', 'Workspace history returns the offering address');
select is(
  public.get_household_workspace('b1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001')->'families'->0->'deceasedPeople'->0->'prayerHistory'->0->'offering'->>'relation',
  'father', 'Legacy workspace history returns the offering relation');
select lives_ok($test$
  select public.create_memorial_registration(
    'b1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001',
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'evening',
    '{"relation":"father","name":"Example Father","address":"Example Address"}'::jsonb)
$test$, 'Retrying the same offering registration succeeds');
select lives_ok($test$
  select public.create_memorial_registration(
    'b1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001',
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'evening')
$test$, 'A legacy retry with four arguments remains compatible');
select is(
  (select prayer_history->0->'offering'->>'name' from public.list_deceased_people('b1000000-0000-4000-8000-000000000001') where code = 'OFFERING-ONE'),
  'Example Father', 'A legacy retry preserves existing offering details');
select is(pg_temp.offering_audit_count(), 1::bigint, 'Offering creation is audited once, including after retries');
select is(pg_temp.offering_audit_name(), 'Example Father', 'Audit captures the offering name');
select lives_ok($test$
  select public.create_memorial_registration(
    'b1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001',
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'evening',
    '{"relation":"mother","name":"Example Mother","address":"Example Address"}'::jsonb)
$test$, 'Submitting changed offering details succeeds');
select is(pg_temp.offering_audit_count(), 2::bigint, 'Changed offering details create an additional audit event');
select throws_ok($test$
  select public.create_memorial_registration(
    'b1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001',
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'evening',
    '{"relation":"father","name":""}'::jsonb)
$test$, 'P0001', 'Invalid offering details', 'Blank offering names are rejected');
select throws_ok($test$
  select public.create_memorial_registration(
    'b1000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000001',
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'evening',
    '{"relation":"father","name":"Example Father"}'::jsonb)
$test$, 'P0001', 'Pagoda access required', 'Offering registration enforces pagoda access');
select lives_ok($test$
  select public.create_memorial_registration(
    'b1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000002',
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'evening')
$test$, 'Legacy clients can create registrations without offering details');
select is(
  (select prayer_history->0->>'offering' from public.list_deceased_people('b1000000-0000-4000-8000-000000000001') where code = 'OFFERING-TWO'),
  null, 'Registrations created by legacy clients have no offering details');
reset role;

select * from finish();
rollback;
