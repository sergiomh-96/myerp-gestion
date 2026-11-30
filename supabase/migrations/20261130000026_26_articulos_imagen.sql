-- =============================================================================
-- 26: Imagen de producto alojada en Supabase Storage (<org_id>/products_images/)
-- =============================================================================

alter table public.articulos
  add column if not exists imagen_path text;
