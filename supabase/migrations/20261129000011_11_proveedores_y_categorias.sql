-- =============================================================================
-- 11: Proveedores (base Fase 1), categorías en árbol y tarifas
-- =============================================================================

create table public.proveedores (
  id                   text primary key default public.fn_gen_id6(),
  organizacion_id      text not null references public.organizaciones(id) on delete cascade,
  nombre               text not null,
  nif                  text,
  email                text,
  telefono             text,
  divisa               text not null default 'EUR',
  plazo_entrega_dias   integer,
  activo               boolean not null default true,
  notas                text,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  creado_por           uuid references auth.users(id) default auth.uid(),
  eliminado_en         timestamptz
);

create index idx_proveedores_org on public.proveedores (organizacion_id);

create trigger trg_proveedores_actualizado
  before update on public.proveedores
  for each row execute function public.fn_set_actualizado_en();

alter table public.proveedores enable row level security;

create policy proveedores_select on public.proveedores
  for select to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'ver')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver')
  );

create policy proveedores_insert on public.proveedores
  for insert to authenticated
  with check (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'crear')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear')
  );

create policy proveedores_update on public.proveedores
  for update to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'editar')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
  )
  with check (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'editar')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
  );

create policy proveedores_delete on public.proveedores
  for delete to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'borrar')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar')
  );

-- Categorías en árbol
create table public.categorias (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  padre_id        text references public.categorias(id) on delete set null,
  nombre          text not null,
  slug            text not null,
  orden           integer not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, slug)
);

create index idx_categorias_org on public.categorias (organizacion_id);
create index idx_categorias_padre on public.categorias (padre_id);

create trigger trg_categorias_actualizado
  before update on public.categorias
  for each row execute function public.fn_set_actualizado_en();

alter table public.categorias enable row level security;

create policy categorias_select on public.categorias
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy categorias_insert on public.categorias
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy categorias_update on public.categorias
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy categorias_delete on public.categorias
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Tarifas de venta
create table public.tarifas (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  nombre          text not null,
  descripcion     text,
  es_general      boolean not null default false,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, nombre)
);

create index idx_tarifas_org on public.tarifas (organizacion_id);

create trigger trg_tarifas_actualizado
  before update on public.tarifas
  for each row execute function public.fn_set_actualizado_en();

alter table public.tarifas enable row level security;

create policy tarifas_select on public.tarifas
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy tarifas_insert on public.tarifas
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy tarifas_update on public.tarifas
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy tarifas_delete on public.tarifas
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Enlazar clientes_condiciones.tarifa_id -> tarifas.id
alter table public.clientes_condiciones
  add constraint fk_clientes_condiciones_tarifa
  foreign key (tarifa_id) references public.tarifas(id);
