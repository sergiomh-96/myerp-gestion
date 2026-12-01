-- =============================================================================
-- 32: Logística en artículos (largo, ancho, alto, peso) y Datos de compra en articulos_proveedores
-- =============================================================================

alter table public.articulos
  add column if not exists largo_cm numeric(10,2) check (largo_cm is null or largo_cm >= 0),
  add column if not exists ancho_cm numeric(10,2) check (ancho_cm is null or ancho_cm >= 0),
  add column if not exists alto_cm  numeric(10,2) check (alto_cm is null or alto_cm >= 0),
  add column if not exists peso_kg  numeric(10,3) check (peso_kg is null or peso_kg >= 0);

alter table public.articulos_proveedores
  add column if not exists coste_envio   numeric(14,4) not null default 0 check (coste_envio >= 0),
  add column if not exists enlace        text,
  add column if not exists observaciones text;
