-- =============================================================================
-- 12: Catálogo de artículos, variantes, costes segregados (RLS), tarifas y proveedores
-- =============================================================================

create type public.tipo_articulo as enum (
  'compraventa',
  'ensamblado',
  'componente',
  'servicio'
);

create type public.tipo_traza as enum ('ninguna', 'lote', 'serie');

create table public.articulos (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  referencia      text not null,
  nombre          text not null,
  descripcion     text,
  tipo            public.tipo_articulo not null default 'compraventa',
  categoria_id    uuid references public.categorias(id) on delete set null,
  unidad          text not null default 'ud',
  precio_venta    numeric(14,4) not null default 0 check (precio_venta >= 0),
  iva_id          uuid references public.impuestos(id),
  controla_stock  boolean not null default true,
  traza           public.tipo_traza not null default 'ninguna',
  stock_minimo    numeric(14,4) not null default 0,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, referencia)
);

create index idx_articulos_org on public.articulos (organizacion_id);
create index idx_articulos_categoria on public.articulos (categoria_id);
create index idx_articulos_tipo on public.articulos (organizacion_id, tipo);

create trigger trg_articulos_actualizado
  before update on public.articulos
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_articulos_auditoria
  after insert or update or delete on public.articulos
  for each row execute function privado.trg_auditoria();

alter table public.articulos enable row level security;

create policy articulos_select on public.articulos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy articulos_insert on public.articulos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy articulos_update on public.articulos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy articulos_delete on public.articulos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Variantes de artículo (color, voltaje, firmware...)
create table public.articulos_variantes (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id     uuid not null references public.articulos(id) on delete cascade,
  sku             text not null,
  nombre          text not null,
  codigo_barras   text,
  atributos       jsonb not null default '{}'::jsonb,
  precio_venta    numeric(14,4) check (precio_venta is null or precio_venta >= 0),
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, sku)
);

create index idx_variantes_org on public.articulos_variantes (organizacion_id);
create index idx_variantes_articulo on public.articulos_variantes (articulo_id);

create trigger trg_variantes_actualizado
  before update on public.articulos_variantes
  for each row execute function public.fn_set_actualizado_en();

alter table public.articulos_variantes enable row level security;

create policy variantes_select on public.articulos_variantes
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy variantes_insert on public.articulos_variantes
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy variantes_update on public.articulos_variantes
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy variantes_delete on public.articulos_variantes
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- =============================================================================
-- TABLA SEGREGADA POR RLS: articulos_costes
-- Solo accesible con permiso catalogo.ver_costes (oculta costes al Comercial).
-- =============================================================================
create table public.articulos_costes (
  id                uuid primary key default gen_random_uuid(),
  organizacion_id   uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id       uuid not null references public.articulos(id) on delete cascade,
  variante_id       uuid references public.articulos_variantes(id) on delete cascade,
  coste_compra      numeric(14,4) not null default 0 check (coste_compra >= 0),
  coste_escandallo  numeric(14,4),
  coste_medio       numeric(14,4),
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz
);

create unique index idx_articulos_costes_unico
  on public.articulos_costes (articulo_id, coalesce(variante_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where eliminado_en is null;
create index idx_articulos_costes_org on public.articulos_costes (organizacion_id);

create trigger trg_articulos_costes_actualizado
  before update on public.articulos_costes
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_articulos_costes_auditoria
  after insert or update or delete on public.articulos_costes
  for each row execute function privado.trg_auditoria();

alter table public.articulos_costes enable row level security;

create policy articulos_costes_select on public.articulos_costes
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_costes_insert on public.articulos_costes
  for insert to authenticated
  with check (
    public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear')
    and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes')
  );

create policy articulos_costes_update on public.articulos_costes
  for update to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
    and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes')
  )
  with check (
    public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
    and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes')
  );

create policy articulos_costes_delete on public.articulos_costes
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Líneas de tarifa (precios por tarifa / volumen)
create table public.tarifas_lineas (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  tarifa_id       uuid not null references public.tarifas(id) on delete cascade,
  articulo_id     uuid not null references public.articulos(id) on delete cascade,
  variante_id     uuid references public.articulos_variantes(id) on delete cascade,
  cantidad_minima numeric(14,4) not null default 1 check (cantidad_minima > 0),
  precio          numeric(14,4) not null check (precio >= 0),
  descuento_pct   numeric(7,4) not null default 0 check (descuento_pct >= 0 and descuento_pct <= 100),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_tarifas_lineas_org on public.tarifas_lineas (organizacion_id);
create index idx_tarifas_lineas_tarifa on public.tarifas_lineas (tarifa_id, articulo_id);

create trigger trg_tarifas_lineas_actualizado
  before update on public.tarifas_lineas
  for each row execute function public.fn_set_actualizado_en();

alter table public.tarifas_lineas enable row level security;

create policy tarifas_lineas_select on public.tarifas_lineas
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy tarifas_lineas_insert on public.tarifas_lineas
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy tarifas_lineas_update on public.tarifas_lineas
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy tarifas_lineas_delete on public.tarifas_lineas
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Proveedores habituales por artículo (también protegido por ver_costes para no filtrar costes de compra)
create table public.articulos_proveedores (
  id                   uuid primary key default gen_random_uuid(),
  organizacion_id      uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id          uuid not null references public.articulos(id) on delete cascade,
  variante_id          uuid references public.articulos_variantes(id) on delete cascade,
  proveedor_id         uuid not null references public.proveedores(id) on delete cascade,
  referencia_proveedor text,
  coste                numeric(14,4) not null default 0 check (coste >= 0),
  plazo_entrega_dias   integer,
  cantidad_minima      numeric(14,4) not null default 1,
  es_habitual          boolean not null default false,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  creado_por           uuid references auth.users(id) default auth.uid(),
  eliminado_en         timestamptz
);

create index idx_articulos_prov_org on public.articulos_proveedores (organizacion_id);
create index idx_articulos_prov_articulo on public.articulos_proveedores (articulo_id);

create trigger trg_articulos_prov_actualizado
  before update on public.articulos_proveedores
  for each row execute function public.fn_set_actualizado_en();

alter table public.articulos_proveedores enable row level security;

create policy articulos_prov_select on public.articulos_proveedores
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_prov_insert on public.articulos_proveedores
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear') and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_prov_update on public.articulos_proveedores
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar') and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar') and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_prov_delete on public.articulos_proveedores
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));
