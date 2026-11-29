-- =============================================================================
-- 18: Almacenes, ubicaciones, lotes, series, libro mayor inmutable y existencias
-- =============================================================================

create type public.tipo_almacen as enum ('normal', 'produccion', 'transito', 'devoluciones');
create type public.tipo_movimiento_stock as enum (
  'compra',
  'venta',
  'fabricacion_consumo',
  'fabricacion_entrada',
  'traspaso',
  'ajuste',
  'devolucion'
);

create table public.almacenes (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  codigo          text not null,
  nombre          text not null,
  tipo            public.tipo_almacen not null default 'normal',
  direccion       text,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_almacenes_org on public.almacenes (organizacion_id);

create trigger trg_almacenes_actualizado
  before update on public.almacenes
  for each row execute function public.fn_set_actualizado_en();

alter table public.almacenes enable row level security;

create policy almacenes_select on public.almacenes
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy almacenes_insert on public.almacenes
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy almacenes_update on public.almacenes
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy almacenes_delete on public.almacenes
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'borrar'));

create table public.ubicaciones (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  almacen_id      uuid not null references public.almacenes(id) on delete cascade,
  codigo          text not null,
  descripcion     text,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (almacen_id, codigo)
);

create index idx_ubicaciones_almacen on public.ubicaciones (almacen_id);

alter table public.ubicaciones enable row level security;

create policy ubicaciones_select on public.ubicaciones
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy ubicaciones_insert on public.ubicaciones
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy ubicaciones_update on public.ubicaciones
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy ubicaciones_delete on public.ubicaciones
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'borrar'));

create table public.lotes (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id     uuid not null references public.articulos(id),
  variante_id     uuid references public.articulos_variantes(id),
  codigo          text not null,
  proveedor_id    uuid references public.proveedores(id),
  fecha_recepcion date not null default current_date,
  fecha_caducidad date,
  notas           text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  unique (organizacion_id, articulo_id, codigo)
);

create index idx_lotes_org on public.lotes (organizacion_id, articulo_id);

alter table public.lotes enable row level security;

create policy lotes_select on public.lotes
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy lotes_insert on public.lotes
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'crear'));
create policy lotes_update on public.lotes
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy lotes_delete on public.lotes
  for delete to authenticated using (false);

create table public.series_producto (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id     uuid not null references public.articulos(id),
  variante_id     uuid references public.articulos_variantes(id),
  lote_id         uuid references public.lotes(id),
  numero_serie    text not null,
  mac_address     text,
  estado          text not null default 'disponible' check (estado in ('disponible', 'reservado', 'entregado', 'devuelto')),
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  unique (organizacion_id, numero_serie)
);

create index idx_series_prod_org on public.series_producto (organizacion_id, articulo_id);

alter table public.series_producto enable row level security;

create policy series_prod_select on public.series_producto
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy series_prod_insert on public.series_producto
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'crear'));
create policy series_prod_update on public.series_producto
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy series_prod_delete on public.series_producto
  for delete to authenticated using (false);

-- LIBRO MAYOR INMUTABLE DE STOCK (Regla 02: solo inserción)
create table public.movimientos_stock (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id     uuid not null references public.articulos(id),
  variante_id     uuid references public.articulos_variantes(id),
  almacen_id      uuid not null references public.almacenes(id),
  ubicacion_id    uuid references public.ubicaciones(id),
  lote_id         uuid references public.lotes(id),
  serie_id        uuid references public.series_producto(id),
  cantidad        numeric(14,4) not null check (cantidad <> 0),
  coste_unitario  numeric(14,4) not null default 0 check (coste_unitario >= 0),
  tipo            public.tipo_movimiento_stock not null,
  origen_tipo     text,
  origen_id       uuid,
  notas           text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid()
);

create index idx_mov_stock_org on public.movimientos_stock (organizacion_id, creado_en desc);
create index idx_mov_stock_art_alm on public.movimientos_stock (articulo_id, almacen_id);
create index idx_mov_stock_lote on public.movimientos_stock (lote_id);

alter table public.movimientos_stock enable row level security;

create policy mov_stock_select on public.movimientos_stock
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy mov_stock_insert on public.movimientos_stock
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'crear'));
create policy mov_stock_update on public.movimientos_stock
  for update to authenticated using (false);
create policy mov_stock_delete on public.movimientos_stock
  for delete to authenticated using (false);

-- Tabla derivada de existencias (mantenida automáticamente por trigger)
create table public.existencias (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id     uuid not null references public.articulos(id),
  variante_id     uuid references public.articulos_variantes(id),
  almacen_id      uuid not null references public.almacenes(id),
  fisico          numeric(14,4) not null default 0,
  reservado       numeric(14,4) not null default 0,
  disponible      numeric(14,4) generated always as (fisico - reservado) stored,
  coste_medio     numeric(14,4) not null default 0,
  actualizado_en  timestamptz not null default now()
);

create unique index idx_existencias_unico
  on public.existencias (articulo_id, coalesce(variante_id, '00000000-0000-0000-0000-000000000000'::uuid), almacen_id);
create index idx_existencias_org on public.existencias (organizacion_id, almacen_id);

alter table public.existencias enable row level security;

create policy existencias_select on public.existencias
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy existencias_insert on public.existencias
  for insert to authenticated with check (false); -- Solo vía trigger
create policy existencias_update on public.existencias
  for update to authenticated using (false);
create policy existencias_delete on public.existencias
  for delete to authenticated using (false);
