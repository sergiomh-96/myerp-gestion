-- =============================================================================
-- 29: Cláusulas legales por tipo de documento en emisores
-- =============================================================================

alter table public.emisores
  add column if not exists clausulas_documentos jsonb not null default '{}'::jsonb;
