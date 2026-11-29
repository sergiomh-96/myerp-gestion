-- =============================================================================
-- 13: Escandallos (BOM multinivel), líneas, operaciones e histórico de costes
-- =============================================================================

create type public.estado_escandallo as enum ('borrador', 'vigente', 'obsoleto');

create table public.escandallos (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  articulo_id     uuid not null references public.articulos(id) on delete cascade,
  variante_id     uuid references public.articulos_variantes(id) on delete cascade,
  version         integer not null default 1 check (version >= 1),
  estado          public.estado_escandallo not null default 'borrador',
  cantidad_base   numeric(14,4) not null default 1 check (cantidad_base > 0),
  coste_indirecto numeric(14,4) not null default 0 check (coste_indirecto >= 0),
  notas           text,
  vigente_desde   date,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_escandallos_org on public.escandallos (organizacion_id);
create index idx_escandallos_articulo on public.escandallos (articulo_id);

-- Solo un escandallo vigente por artículo y variante
create unique index idx_escandallo_unico_vigente
  on public.escandallos (articulo_id, coalesce(variante_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where estado = 'vigente' and eliminado_en is null;

create unique index idx_escandallo_version_unica
  on public.escandallos (articulo_id, coalesce(variante_id, '00000000-0000-0000-0000-000000000000'::uuid), version)
  where eliminado_en is null;

create trigger trg_escandallos_actualizado
  before update on public.escandallos
  for each row execute function public.fn_set_actualizado_en();

alter table public.escandallos enable row level security;

create policy escandallos_select on public.escandallos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy escandallos_insert on public.escandallos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy escandallos_update on public.escandallos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy escandallos_delete on public.escandallos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Líneas de escandallo (componentes)
create table public.escandallo_lineas (
  id                     uuid primary key default gen_random_uuid(),
  organizacion_id        uuid not null references public.organizaciones(id) on delete cascade,
  escandallo_id          uuid not null references public.escandallos(id) on delete cascade,
  componente_articulo_id uuid not null references public.articulos(id),
  componente_variante_id uuid references public.articulos_variantes(id),
  cantidad               numeric(14,4) not null check (cantidad > 0),
  unidad                 text not null default 'ud',
  merma_pct              numeric(7,4) not null default 0 check (merma_pct >= 0 and merma_pct < 100),
  opcional               boolean not null default false,
  aplica_variantes       uuid[] not null default '{}',
  orden                  integer not null default 0,
  creado_en              timestamptz not null default now(),
  actualizado_en         timestamptz not null default now(),
  creado_por             uuid references auth.users(id) default auth.uid(),
  eliminado_en           timestamptz
);

create index idx_escandallo_lineas_org on public.escandallo_lineas (organizacion_id);
create index idx_escandallo_lineas_escandallo on public.escandallo_lineas (escandallo_id);
create index idx_escandallo_lineas_componente on public.escandallo_lineas (componente_articulo_id);

create trigger trg_escandallo_lineas_actualizado
  before update on public.escandallo_lineas
  for each row execute function public.fn_set_actualizado_en();

alter table public.escandallo_lineas enable row level security;

create policy escandallo_lineas_select on public.escandallo_lineas
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy escandallo_lineas_insert on public.escandallo_lineas
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy escandallo_lineas_update on public.escandallo_lineas
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy escandallo_lineas_delete on public.escandallo_lineas
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Operaciones opcionales (montaje, firmware, test, embalaje)
create table public.escandallo_operaciones (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  escandallo_id   uuid not null references public.escandallos(id) on delete cascade,
  nombre          text not null,
  tiempo_minutos  numeric(10,2) not null default 0 check (tiempo_minutos >= 0),
  coste_hora      numeric(14,4) not null default 0 check (coste_hora >= 0),
  orden           integer not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_escandallo_ops_org on public.escandallo_operaciones (organizacion_id);
create index idx_escandallo_ops_escandallo on public.escandallo_operaciones (escandallo_id);

create trigger trg_escandallo_ops_actualizado
  before update on public.escandallo_operaciones
  for each row execute function public.fn_set_actualizado_en();

alter table public.escandallo_operaciones enable row level security;

create policy escandallo_ops_select on public.escandallo_operaciones
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy escandallo_ops_insert on public.escandallo_operaciones
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy escandallo_ops_update on public.escandallo_operaciones
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy escandallo_ops_delete on public.escandallo_operaciones
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Histórico de costes calculados (protegido por catalogo.ver_costes)
create table public.escandallo_costes_historico (
  id                uuid primary key default gen_random_uuid(),
  organizacion_id   uuid not null references public.organizaciones(id) on delete cascade,
  escandallo_id     uuid not null references public.escandallos(id) on delete cascade,
  coste_materiales  numeric(14,4) not null,
  coste_operaciones numeric(14,4) not null default 0,
  coste_indirecto   numeric(14,4) not null default 0,
  coste_unitario    numeric(14,4) not null,
  creado_en         timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid()
);

create index idx_escandallo_hist_org on public.escandallo_costes_historico (organizacion_id);
create index idx_escandallo_hist_esc on public.escandallo_costes_historico (escandallo_id, creado_en desc);

alter table public.escandallo_costes_historico enable row level security;

create policy escandallo_hist_select on public.escandallo_costes_historico
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy escandallo_hist_insert on public.escandallo_costes_historico
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy escandallo_hist_update on public.escandallo_costes_historico
  for update to authenticated
  using (false);

create policy escandallo_hist_delete on public.escandallo_costes_historico
  for delete to authenticated
  using (false);
