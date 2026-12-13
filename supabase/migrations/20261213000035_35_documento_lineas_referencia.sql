-- =============================================================================
-- 35: Referencia libre en líneas de documentos de venta (presupuestos, pedidos, albaranes, facturas)
-- =============================================================================

alter table public.documento_lineas
  add column if not exists referencia text;
