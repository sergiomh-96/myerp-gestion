-- =============================================================================
-- 27: Bucket products_images en Supabase Storage con aislamiento por organizacion_id
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('products_images', 'products_images', false)
on conflict (id) do nothing;

drop policy if exists storage_products_images_select on storage.objects;
create policy storage_products_images_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

drop policy if exists storage_products_images_insert on storage.objects;
create policy storage_products_images_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

drop policy if exists storage_products_images_update on storage.objects;
create policy storage_products_images_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

drop policy if exists storage_products_images_delete on storage.objects;
create policy storage_products_images_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_tiene_permiso(((storage.foldername(name))[1]), 'catalogo', 'editar')
  );
