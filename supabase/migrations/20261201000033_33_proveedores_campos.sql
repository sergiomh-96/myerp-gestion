-- =============================================================================
-- 33: Campos provincia, pais y web en proveedores
-- =============================================================================

alter table public.proveedores
  add column if not exists provincia text,
  add column if not exists pais      text not null default 'ES',
  add column if not exists web       text;
