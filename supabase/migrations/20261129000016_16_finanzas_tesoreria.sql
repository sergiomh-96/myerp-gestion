-- =============================================================================
-- 16: Finanzas: cuentas bancarias, vencimientos, cobros/pagos y gastos
-- =============================================================================

create type public.tipo_vencimiento as enum ('cobro', 'pago');
create type public.estado_vencimiento as enum ('pendiente', 'parcial', 'cobrado', 'vencido', 'impagado');

create table public.cuentas_bancarias (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  emisor_id       text not null references public.emisores(id),
  nombre          text not null,
  iban            text not null,
  saldo_inicial   numeric(14,2) not null default 0,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_cuentas_banc_emisor on public.cuentas_bancarias (organizacion_id, emisor_id);

create trigger trg_cuentas_banc_actualizado
  before update on public.cuentas_bancarias
  for each row execute function public.fn_set_actualizado_en();

alter table public.cuentas_bancarias enable row level security;

create policy cuentas_banc_select on public.cuentas_bancarias
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy cuentas_banc_insert on public.cuentas_bancarias
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy cuentas_banc_update on public.cuentas_bancarias
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy cuentas_banc_delete on public.cuentas_bancarias
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));

-- Gastos (tickets y facturas de gasto imputadas a un emisor)
create table public.gastos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  emisor_id       text not null references public.emisores(id),
  proveedor_id    text references public.proveedores(id),
  proveedor_nombre text not null,
  proveedor_nif   text,
  categoria       text not null default 'General',
  numero_factura  text,
  fecha           date not null default current_date,
  base_imponible  numeric(14,2) not null default 0,
  iva_pct         numeric(7,4) not null default 21,
  cuota_iva       numeric(14,2) not null default 0,
  irpf_pct        numeric(7,4) not null default 0,
  cuota_irpf      numeric(14,2) not null default 0,
  total           numeric(14,2) not null default 0,
  iva_deducible   boolean not null default true,
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'pagado')),
  archivo_path    text,
  notas           text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_gastos_emisor on public.gastos (organizacion_id, emisor_id, fecha desc);

create trigger trg_gastos_actualizado
  before update on public.gastos
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_gastos_auditoria
  after insert or update or delete on public.gastos
  for each row execute function privado.trg_auditoria();

alter table public.gastos enable row level security;

create policy gastos_select on public.gastos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy gastos_insert on public.gastos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy gastos_update on public.gastos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy gastos_delete on public.gastos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));

-- Vencimientos de cobro y pago
create table public.vencimientos (
  id                 text primary key default public.fn_gen_id6(),
  organizacion_id    text not null references public.organizaciones(id) on delete cascade,
  emisor_id          text not null references public.emisores(id),
  tipo               public.tipo_vencimiento not null default 'cobro',
  documento_venta_id text references public.documentos_venta(id),
  gasto_id           text references public.gastos(id),
  cliente_id         text references public.clientes(id),
  concepto           text not null,
  fecha_vencimiento  date not null,
  importe            numeric(14,2) not null,
  importe_pagado     numeric(14,2) not null default 0,
  estado             public.estado_vencimiento not null default 'pendiente',
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid(),
  eliminado_en       timestamptz
);

create index idx_vencimientos_emisor on public.vencimientos (organizacion_id, emisor_id, fecha_vencimiento);
create index idx_vencimientos_doc on public.vencimientos (documento_venta_id);

create trigger trg_vencimientos_actualizado
  before update on public.vencimientos
  for each row execute function public.fn_set_actualizado_en();

alter table public.vencimientos enable row level security;

create policy vencimientos_select on public.vencimientos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy vencimientos_insert on public.vencimientos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy vencimientos_update on public.vencimientos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy vencimientos_delete on public.vencimientos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));

-- Cobros y pagos (parciales o totales)
create table public.cobros_pagos (
  id                 text primary key default public.fn_gen_id6(),
  organizacion_id    text not null references public.organizaciones(id) on delete cascade,
  emisor_id          text not null references public.emisores(id),
  vencimiento_id     text not null references public.vencimientos(id),
  cuenta_bancaria_id text references public.cuentas_bancarias(id),
  forma_pago_id      text references public.formas_pago(id),
  tipo               public.tipo_vencimiento not null,
  fecha              date not null default current_date,
  importe            numeric(14,2) not null check (importe > 0),
  referencia         text,
  notas              text,
  creado_en          timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid()
);

create index idx_cobros_pagos_venc on public.cobros_pagos (vencimiento_id);
create index idx_cobros_pagos_emisor on public.cobros_pagos (organizacion_id, emisor_id, fecha desc);

alter table public.cobros_pagos enable row level security;

create policy cobros_pagos_select on public.cobros_pagos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy cobros_pagos_insert on public.cobros_pagos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy cobros_pagos_update on public.cobros_pagos
  for update to authenticated using (false);
create policy cobros_pagos_delete on public.cobros_pagos
  for delete to authenticated using (false);
