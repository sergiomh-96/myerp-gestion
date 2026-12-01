-- =============================================================================
-- 30: Campo Referencia Proveedor en artículos del catálogo
-- =============================================================================

alter table public.articulos
  add column if not exists referencia_proveedor text;

create index if not exists idx_articulos_ref_proveedor
  on public.articulos (organizacion_id, referencia_proveedor);
