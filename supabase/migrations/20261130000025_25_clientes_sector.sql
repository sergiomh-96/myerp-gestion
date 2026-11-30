-- =============================================================================
-- 25: Sector de actividad en clientes
-- =============================================================================

create type public.sector_cliente as enum (
  'instalador_clima',
  'instalador_electrico',
  'distribuidor',
  'reformista',
  'particular',
  'fontanero',
  'integrador',
  'arquitecto',
  'ingeniero'
);

alter table public.clientes
  add column if not exists sector public.sector_cliente;

create index if not exists idx_clientes_sector
  on public.clientes (organizacion_id, sector);
