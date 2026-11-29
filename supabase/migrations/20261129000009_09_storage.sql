-- =============================================================================
-- 09: Buckets privados de Supabase Storage con aislamiento por organizacion_id
-- =============================================================================

insert into storage.buckets (id, name, public)
values
  ('logos', 'logos', false),
  ('adjuntos', 'adjuntos', false),
  ('documentos', 'documentos', false)
on conflict (id) do nothing;

-- Estructura de path obligatoria: <organizacion_id>/...
create policy storage_org_select on storage.objects
  for select to authenticated
  using (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.fn_es_miembro(((storage.foldername(name))[1])::uuid)
  );

create policy storage_org_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.fn_es_miembro(((storage.foldername(name))[1])::uuid)
  );

create policy storage_org_update on storage.objects
  for update to authenticated
  using (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.fn_es_miembro(((storage.foldername(name))[1])::uuid)
  );

create policy storage_org_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.fn_tiene_permiso(((storage.foldername(name))[1])::uuid, 'configuracion', 'borrar')
  );
