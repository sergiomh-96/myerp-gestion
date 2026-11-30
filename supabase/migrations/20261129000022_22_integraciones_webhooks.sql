-- =============================================================================
-- 22: Integraciones, webhooks idempotentes y movimientos bancarios (conciliación)
-- =============================================================================

create type public.proveedor_integracion as enum ('shopify', 'meta_ads', 'gmail', 'banca');
create type public.estado_webhook as enum ('pendiente', 'procesado', 'fallido');

create table public.integraciones_config (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  proveedor         public.proveedor_integracion not null,
  emisor_defecto_id text references public.emisores(id),
  activa            boolean not null default false,
  ajustes           jsonb not null default '{}'::jsonb,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz,
  unique (organizacion_id, proveedor)
);

create trigger trg_integraciones_actualizado
  before update on public.integraciones_config
  for each row execute function public.fn_set_actualizado_en();

alter table public.integraciones_config enable row level security;

create policy integraciones_select on public.integraciones_config
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'ver'));
create policy integraciones_insert on public.integraciones_config
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));
create policy integraciones_update on public.integraciones_config
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));
create policy integraciones_delete on public.integraciones_config
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar'));

-- Idempotencia y auditoría de webhooks (skill edge-webhook-sync)
create table public.webhook_eventos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text references public.organizaciones(id) on delete cascade,
  proveedor       text not null,
  evento_id       text not null,
  topic           text,
  payload         jsonb not null default '{}'::jsonb,
  estado          public.estado_webhook not null default 'pendiente',
  error_mensaje   text,
  procesado_en    timestamptz,
  creado_en       timestamptz not null default now(),
  unique (proveedor, evento_id)
);

create index idx_webhook_eventos_org on public.webhook_eventos (organizacion_id, creado_en desc);

alter table public.webhook_eventos enable row level security;

create policy webhook_eventos_select on public.webhook_eventos
  for select to authenticated
  using (organizacion_id is not null and public.fn_tiene_permiso(organizacion_id, 'configuracion', 'ver'));
create policy webhook_eventos_insert on public.webhook_eventos
  for insert to authenticated with check (false); -- Solo desde Edge Functions (service_role)
create policy webhook_eventos_update on public.webhook_eventos
  for update to authenticated using (false);
create policy webhook_eventos_delete on public.webhook_eventos
  for delete to authenticated using (false);

-- Movimientos bancarios importados (CSV / Norma 43) para conciliación
create table public.movimientos_bancarios (
  id                 text primary key default public.fn_gen_id6(),
  organizacion_id    text not null references public.organizaciones(id) on delete cascade,
  emisor_id          text not null references public.emisores(id),
  cuenta_bancaria_id text not null references public.cuentas_bancarias(id) on delete cascade,
  fecha              date not null,
  concepto           text not null,
  importe            numeric(14,2) not null,
  referencia         text,
  conciliado         boolean not null default false,
  cobro_pago_id      text references public.cobros_pagos(id),
  creado_en          timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid()
);

create index idx_mov_banc_cuenta on public.movimientos_bancarios (cuenta_bancaria_id, fecha desc);

alter table public.movimientos_bancarios enable row level security;

create policy mov_banc_select on public.movimientos_bancarios
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy mov_banc_insert on public.movimientos_bancarios
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy mov_banc_update on public.movimientos_bancarios
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy mov_banc_delete on public.movimientos_bancarios
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));
