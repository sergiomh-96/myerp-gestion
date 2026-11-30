-- =============================================================================
-- 19: Órdenes de fabricación, reservas y trazabilidad de consumos
-- =============================================================================

create type public.estado_orden_fabricacion as enum (
  'borrador',
  'confirmada',
  'en_curso',
  'terminada',
  'cancelada'
);

create table public.ordenes_fabricacion (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  codigo            text not null,
  articulo_id       text not null references public.articulos(id),
  variante_id       text references public.articulos_variantes(id),
  escandallo_id     text not null references public.escandallos(id),
  cantidad          numeric(14,4) not null check (cantidad > 0),
  almacen_origen_id text not null references public.almacenes(id),
  almacen_destino_id text not null references public.almacenes(id),
  estado            public.estado_orden_fabricacion not null default 'borrador',
  lote_salida_id    text references public.lotes(id),
  fecha_prevista    date default current_date,
  fecha_fin         timestamptz,
  notas             text,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_of_org on public.ordenes_fabricacion (organizacion_id, estado);

create trigger trg_of_actualizado
  before update on public.ordenes_fabricacion
  for each row execute function public.fn_set_actualizado_en();

alter table public.ordenes_fabricacion enable row level security;

create policy of_select on public.ordenes_fabricacion
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'produccion', 'ver'));
create policy of_insert on public.ordenes_fabricacion
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'produccion', 'crear'));
create policy of_update on public.ordenes_fabricacion
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'produccion', 'editar'));
create policy of_delete on public.ordenes_fabricacion
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'produccion', 'borrar'));

-- Trazabilidad de consumos (qué lotes de componentes forman cada lote/dispositivo fabricado)
create table public.trazabilidad_consumos (
  id                     text primary key default public.fn_gen_id6(),
  organizacion_id        text not null references public.organizaciones(id) on delete cascade,
  orden_fabricacion_id   text not null references public.ordenes_fabricacion(id) on delete cascade,
  lote_final_id          text references public.lotes(id),
  serie_final_id         text references public.series_producto(id),
  articulo_componente_id text not null references public.articulos(id),
  lote_componente_id     text references public.lotes(id),
  cantidad_consumida     numeric(14,4) not null check (cantidad_consumida > 0),
  creado_en              timestamptz not null default now(),
  creado_por             uuid references auth.users(id) default auth.uid()
);

create index idx_traza_lote_final on public.trazabilidad_consumos (lote_final_id);
create index idx_traza_lote_comp on public.trazabilidad_consumos (lote_componente_id);

alter table public.trazabilidad_consumos enable row level security;

create policy traza_select on public.trazabilidad_consumos
  for select to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'stock', 'ver')
    or public.fn_tiene_permiso(organizacion_id, 'produccion', 'ver')
  );
create policy traza_insert on public.trazabilidad_consumos
  for insert to authenticated with check (false); -- Solo vía fn_terminar_orden_fabricacion
create policy traza_update on public.trazabilidad_consumos
  for update to authenticated using (false);
create policy traza_delete on public.trazabilidad_consumos
  for delete to authenticated using (false);
