-- =============================================================================
-- 21: Pedidos de compra, líneas, recepción atómica con lote y reposición sugerida
-- =============================================================================

create type public.estado_pedido_compra as enum (
  'borrador',
  'enviado',
  'recibido_parcial',
  'recibido',
  'cancelado'
);

create table public.pedidos_compra (
  id                 uuid primary key default gen_random_uuid(),
  organizacion_id    uuid not null references public.organizaciones(id) on delete cascade,
  emisor_id          uuid not null references public.emisores(id),
  proveedor_id       uuid not null references public.proveedores(id),
  almacen_destino_id uuid not null references public.almacenes(id),
  codigo             text not null,
  estado             public.estado_pedido_compra not null default 'borrador',
  fecha_pedido       date not null default current_date,
  fecha_prevista     date,
  base_imponible     numeric(14,2) not null default 0,
  total_iva          numeric(14,2) not null default 0,
  total              numeric(14,2) not null default 0,
  notas              text,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid(),
  eliminado_en       timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_ped_compra_org on public.pedidos_compra (organizacion_id, estado);
create index idx_ped_compra_emisor on public.pedidos_compra (emisor_id);

create trigger trg_ped_compra_actualizado
  before update on public.pedidos_compra
  for each row execute function public.fn_set_actualizado_en();

alter table public.pedidos_compra enable row level security;

create policy ped_compra_select on public.pedidos_compra
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'ver') and public.fn_puede_emisor(emisor_id));
create policy ped_compra_insert on public.pedidos_compra
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'compras', 'crear') and public.fn_puede_emisor(emisor_id));
create policy ped_compra_update on public.pedidos_compra
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar') and public.fn_puede_emisor(emisor_id));
create policy ped_compra_delete on public.pedidos_compra
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'borrar') and public.fn_puede_emisor(emisor_id));

create table public.pedidos_compra_lineas (
  id                uuid primary key default gen_random_uuid(),
  organizacion_id   uuid not null references public.organizaciones(id) on delete cascade,
  pedido_compra_id  uuid not null references public.pedidos_compra(id) on delete cascade,
  articulo_id       uuid not null references public.articulos(id),
  descripcion       text not null,
  cantidad_pedida   numeric(14,4) not null check (cantidad_pedida > 0),
  cantidad_recibida numeric(14,4) not null default 0 check (cantidad_recibida >= 0),
  coste_unitario    numeric(14,4) not null default 0 check (coste_unitario >= 0),
  iva_pct           numeric(7,4) not null default 21,
  base_linea        numeric(14,2) generated always as (round(cantidad_pedida * coste_unitario, 2)) stored,
  cuota_iva         numeric(14,2) generated always as (round(round(cantidad_pedida * coste_unitario, 2) * (iva_pct / 100.0), 2)) stored,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz
);

create index idx_ped_compra_lin_ped on public.pedidos_compra_lineas (pedido_compra_id);

alter table public.pedidos_compra_lineas enable row level security;

create policy ped_compra_lin_select on public.pedidos_compra_lineas
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'compras', 'ver'));
create policy ped_compra_lin_insert on public.pedidos_compra_lineas
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'compras', 'crear'));
create policy ped_compra_lin_update on public.pedidos_compra_lineas
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar'));
create policy ped_compra_lin_delete on public.pedidos_compra_lineas
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'compras', 'borrar'));

-- Recepción atómica de pedido de compra: entra al almacén con lote y actualiza costes
create or replace function public.fn_recibir_pedido_compra(
  p_pedido_id   uuid,
  p_codigo_lote text default null
)
returns public.pedidos_compra
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ped      public.pedidos_compra%rowtype;
  v_lin      record;
  v_pend     numeric(14,4);
  v_lote_id  uuid;
begin
  select * into v_ped from public.pedidos_compra where id = p_pedido_id for update;
  if not found then
    raise exception 'Pedido de compra no encontrado';
  end if;

  if auth.uid() is not null and not (
    public.fn_tiene_permiso(v_ped.organizacion_id, 'compras', 'aprobar')
    or public.fn_tiene_permiso(v_ped.organizacion_id, 'stock', 'crear')
  ) then
    raise exception 'Sin permiso para recibir pedidos de compra';
  end if;

  if v_ped.estado in ('recibido', 'cancelado') then
    raise exception 'El pedido ya está %', v_ped.estado;
  end if;

  for v_lin in
    select * from public.pedidos_compra_lineas
    where pedido_compra_id = p_pedido_id and eliminado_en is null
  loop
    v_pend := round(v_lin.cantidad_pedida - v_lin.cantidad_recibida, 4);
    if v_pend > 0 then
      v_lote_id := null;
      if trim(coalesce(p_codigo_lote, '')) <> '' then
        insert into public.lotes (organizacion_id, articulo_id, codigo, proveedor_id, creado_por)
        values (v_ped.organizacion_id, v_lin.articulo_id, trim(p_codigo_lote), v_ped.proveedor_id, auth.uid())
        on conflict (organizacion_id, articulo_id, codigo) do update set proveedor_id = excluded.proveedor_id
        returning id into v_lote_id;
      end if;

      insert into public.movimientos_stock (
        organizacion_id, articulo_id, almacen_id, lote_id, cantidad, coste_unitario,
        tipo, origen_tipo, origen_id, notas, creado_por
      ) values (
        v_ped.organizacion_id, v_lin.articulo_id, v_ped.almacen_destino_id, v_lote_id,
        v_pend, v_lin.coste_unitario,
        'compra', 'pedido_compra', v_ped.id, 'Recepción ' || v_ped.codigo, auth.uid()
      );

      insert into public.articulos_costes (organizacion_id, articulo_id, coste_compra, creado_por)
      values (v_ped.organizacion_id, v_lin.articulo_id, v_lin.coste_unitario, auth.uid())
      on conflict (articulo_id, coalesce(variante_id, '00000000-0000-0000-0000-000000000000'::uuid))
      where eliminado_en is null
      do update set coste_compra = excluded.coste_compra, actualizado_en = now();

      update public.pedidos_compra_lineas
      set cantidad_recibida = cantidad_pedida, actualizado_en = now()
      where id = v_lin.id;
    end if;
  end loop;

  update public.pedidos_compra
  set estado = 'recibido', actualizado_en = now()
  where id = p_pedido_id
  returning * into v_ped;

  return v_ped;
end;
$$;

-- Reposición sugerida: stock mínimo + necesidades de OF pendientes - disponible - en tránsito
create or replace function public.fn_reposicion_sugerida(p_organizacion_id uuid)
returns table (
  articulo_id          uuid,
  referencia           text,
  nombre               text,
  stock_disponible     numeric(14,4),
  stock_minimo         numeric(14,4),
  necesidad_of         numeric(14,4),
  en_pedido_compra     numeric(14,4),
  cantidad_sugerida    numeric(14,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  with disp as (
    select articulo_id, coalesce(sum(disponible), 0)::numeric(14,4) as disponible
    from public.existencias
    where organizacion_id = p_organizacion_id and variante_id is null
    group by articulo_id
  ),
  en_curso_compra as (
    select l.articulo_id, coalesce(sum(greatest(l.cantidad_pedida - l.cantidad_recibida, 0)), 0)::numeric(14,4) as pendiente
    from public.pedidos_compra_lineas l
    join public.pedidos_compra p on p.id = l.pedido_compra_id
    where p.organizacion_id = p_organizacion_id
      and p.estado in ('borrador', 'enviado', 'recibido_parcial')
      and p.eliminado_en is null
      and l.eliminado_en is null
    group by l.articulo_id
  ),
  nec_of as (
    select
      ex.componente_articulo_id as articulo_id,
      coalesce(sum(ex.cantidad_con_merma), 0)::numeric(14,4) as necesario
    from public.ordenes_fabricacion ofab
    cross join lateral public.fn_explotar_escandallo(ofab.escandallo_id, ofab.cantidad, ofab.variante_id) ex
    where ofab.organizacion_id = p_organizacion_id
      and ofab.estado in ('borrador', 'confirmada', 'en_curso')
      and ofab.eliminado_en is null
      and ex.es_hoja = true
    group by ex.componente_articulo_id
  )
  select
    a.id as articulo_id,
    a.referencia,
    a.nombre,
    coalesce(d.disponible, 0) as stock_disponible,
    a.stock_minimo,
    coalesce(n.necesario, 0) as necesidad_of,
    coalesce(c.pendiente, 0) as en_pedido_compra,
    round(
      greatest((a.stock_minimo + coalesce(n.necesario, 0)) - (coalesce(d.disponible, 0) + coalesce(c.pendiente, 0)), 0),
      4
    ) as cantidad_sugerida
  from public.articulos a
  left join disp d on d.articulo_id = a.id
  left join nec_of n on n.articulo_id = a.id
  left join en_curso_compra c on c.articulo_id = a.id
  where a.organizacion_id = p_organizacion_id
    and a.controla_stock = true
    and a.activo = true
    and a.eliminado_en is null
    and (auth.uid() is null or public.fn_tiene_permiso(p_organizacion_id, 'compras', 'ver'))
    and ((a.stock_minimo + coalesce(n.necesario, 0)) - (coalesce(d.disponible, 0) + coalesce(c.pendiente, 0))) > 0
  order by cantidad_sugerida desc;
$$;
