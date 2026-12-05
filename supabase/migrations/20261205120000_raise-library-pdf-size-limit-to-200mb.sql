-- Raise the PDF upload limit from 100 MB to 200 MB (209715200 bytes).
-- The browser limit (LIBRARY_MAX_PDF_BYTES) and the library-lifecycle request contract must match.
-- Existing tickets stay valid: every size accepted before is still inside the new range.
alter table public.library_documents
  drop constraint if exists library_documents_s3_ticket_check,
  add constraint library_documents_s3_ticket_check check (
    (status in ('pending', 'cleaning') and staging_path = 'pending/' || id::text || '.pdf'
      and expected_size between 1 and 209715200)
    or status in ('published', 'deleting')
  );

create or replace function public.prepare_s3_library_upload(
  p_actor_id uuid, p_category_id uuid, p_title text, p_author text,
  p_original_filename text, p_expected_size bigint
)
returns table(document_id uuid, storage_path text, staging_path text, upload_expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare new_id uuid := gen_random_uuid(); expires timestamptz := now() + interval '15 minutes';
begin
  perform public.require_s3_lifecycle_actor(p_actor_id);
  perform public.assert_library_storage_writable();
  if btrim(coalesce(p_title, '')) = '' or btrim(coalesce(p_original_filename, '')) = ''
    or lower(p_original_filename) !~ '\.pdf$' or p_expected_size not between 1 and 209715200 then
    raise exception 'Invalid PDF upload ticket';
  end if;
  if not exists (select 1 from public.library_categories where id = p_category_id) then raise exception 'Category not found'; end if;
  insert into public.library_documents (
    id, category_id, title, author, original_filename, storage_path, staging_path,
    expected_size, status, created_by_user_id, upload_expires_at
  ) values (
    new_id, p_category_id, btrim(p_title), nullif(btrim(coalesce(p_author, '')), ''), btrim(p_original_filename),
    'documents/' || new_id::text || '.pdf', 'pending/' || new_id::text || '.pdf', p_expected_size,
    'pending', p_actor_id, expires
  );
  insert into public.audit_events (actor_id, action, entity_type, entity_id, after_state)
  values (p_actor_id, 'library_s3_upload_prepared', 'library_document', new_id,
    jsonb_build_object('status', 'pending', 'expected_size', p_expected_size));
  return query select new_id, 'documents/' || new_id::text || '.pdf', 'pending/' || new_id::text || '.pdf', expires;
end;
$$;
