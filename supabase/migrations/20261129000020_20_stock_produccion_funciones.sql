-- =============================================================================
-- 20: Triggers de inmutabilidad y existencias + RPCs de stock, fabricación y trazabilidad
-- =============================================================================

-- 1. Inmutabilidad estricta en movimientos_stock
create or replace function privado.trg_movimientos_stock_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Los movimientos de stock son inmutables (%): registra un movimiento de ajuste o devolución', tg_op;
end;
$$;

create trigger trg_mov_stock_no_update_delete
  before update or delete on public.movimientos_stock
  for each row execute function privado.trg_movimientos_stock_inmutable();

-- 2. Trigger de existencias y coste medio ponderado
create or replace function privado.trg_actualizar_existencias()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ex            public.existencias%rowtype;
  v_nuevo_fisico  numeric(14,4);
  v_nuevo_coste   numeric(14,4);
begin
  select * into v_ex
  from public.existencias
  where articulo_id = new.articulo_id
    and variante_id is not distinct from new.variante_id
    and almacen_id = new.almacen_id
  for update;

  if not found then
    v_nuevo_fisico := new.cantidad;
    v_nuevo_coste := case when new.cantidad > 0 then new.coste_unitario else 0 end;

    insert into public.existencias (
      organizacion_id, articulo_id, variante_id, almacen_id, fisico, coste_medio
    ) values (
      new.organizacion_id, new.articulo_id, new.variante_id, new.almacen_id, v_nuevo_fisico, v_nuevo_coste
    );
  else
    v_nuevo_fisico := round(v_ex.fisico + new.cantidad, 4);
    if new.cantidad > 0 and new.coste_unitario > 0 and v_nuevo_fisico > 0 then
      v_nuevo_coste := round(
        ((greatest(v_ex.fisico, 0) * v_ex.coste_medio) + (new.cantidad * new.coste_unitario))
        / (greatest(v_ex.fisico, 0) + new.cantidad),
        4
      );
    else
      v_nuevo_coste := v_ex.coste_medio;
    end if;

    update public.existencias
    set fisico = v_nuevo_fisico, coste_medio = v_nuevo_coste, actualizado_en = now()
    where id = v_ex.id;
  end if;

  return new;
end;
$$;

create trigger trg_mov_stock_existencias
  after insert on public.movimientos_stock
  for each row execute function privado.trg_actualizar_existencias();

-- 3. Traspaso atómico entre dos almacenes
create or replace function public.fn_traspaso_stock(
  p_organizacion_id   uuid,
  p_articulo_id       uuid,
  p_almacen_origen_id uuid,
  p_almacen_dest_id   uuid,
  p_cantidad          numeric,
  p_lote_id           uuid default null,
  p_notas             text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coste numeric(14,4) := 0;
begin
  if p_cantidad <= 0 then
    raise exception 'La cantidad a traspasar debe ser positiva';
  end if;
  if p_almacen_origen_id = p_almacen_dest_id then
    raise exception 'El almacén de origen y destino deben ser distintos';
  end if;
  if auth.uid() is not null and not public.fn_tiene_permiso(p_organizacion_id, 'stock', 'crear') then
    raise exception 'Sin permiso para mover stock';
  end if;

  select coalesce(coste_medio, 0) into v_coste
  from public.existencias
  where articulo_id = p_articulo_id and almacen_id = p_almacen_origen_id and variante_id is null;

  insert into public.movimientos_stock (
    organizacion_id, articulo_id, almacen_id, lote_id, cantidad, coste_unitario, tipo, notas, creado_por
  ) values
    (p_organizacion_id, p_articulo_id, p_almacen_origen_id, p_lote_id, -p_cantidad, coalesce(v_coste, 0), 'traspaso', p_notas, auth.uid()),
    (p_organizacion_id, p_articulo_id, p_almacen_dest_id,   p_lote_id,  p_cantidad, coalesce(v_coste, 0), 'traspaso', p_notas, auth.uid());

  return true;
end;
$$;

-- 4. Terminar orden de fabricación: consumo de componentes + entrada con lote + trazabilidad
create or replace function public.fn_terminar_orden_fabricacion(
  p_of_id               uuid,
  p_codigo_lote_salida  text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_of           public.ordenes_fabricacion%rowtype;
  v_lote_salida  uuid;
  v_comp         record;
  v_lote_comp    uuid;
  v_coste_total  numeric(14,4) := 0;
  v_coste_comp   numeric(14,4);
begin
  select * into v_of from public.ordenes_fabricacion where id = p_of_id for update;
  if not found then
    raise exception 'Orden de fabricación no encontrada';
  end if;

  if auth.uid() is not null and not public.fn_tiene_permiso(v_of.organizacion_id, 'produccion', 'aprobar') then
    raise exception 'Sin permiso para terminar órdenes de fabricación';
  end if;

  if v_of.estado in ('terminada', 'cancelada') then
    raise exception 'La orden ya está %', v_of.estado;
  end if;

  -- Crear lote de producto terminado
  insert into public.lotes (organizacion_id, articulo_id, variante_id, codigo, creado_por)
  values (v_of.organizacion_id, v_of.articulo_id, v_of.variante_id, trim(p_codigo_lote_salida), auth.uid())
  returning id into v_lote_salida;

  -- Consumir todos los componentes hoja explotados del escandallo
  for v_comp in
    select * from public.fn_explotar_escandallo(v_of.escandallo_id, v_of.cantidad, v_of.variante_id)
    where es_hoja = true
  loop
    -- Seleccionar último lote disponible del componente (si existe) para trazabilidad
    select l.id into v_lote_comp
    from public.lotes l
    where l.organizacion_id = v_of.organizacion_id
      and l.articulo_id = v_comp.componente_articulo_id
    order by l.fecha_recepcion desc, l.creado_en desc
    limit 1;

    select coalesce(ex.coste_medio, 0) into v_coste_comp
    from public.existencias ex
    where ex.articulo_id = v_comp.componente_articulo_id
      and ex.almacen_id = v_of.almacen_origen_id
      and ex.variante_id is null;

    v_coste_comp := coalesce(v_coste_comp, 0);
    v_coste_total := v_coste_total + round(v_comp.cantidad_con_merma * v_coste_comp, 4);

    insert into public.movimientos_stock (
      organizacion_id, articulo_id, almacen_id, lote_id, cantidad, coste_unitario,
      tipo, origen_tipo, origen_id, notas, creado_por
    ) values (
      v_of.organizacion_id, v_comp.componente_articulo_id, v_of.almacen_origen_id, v_lote_comp,
      -v_comp.cantidad_con_merma, v_coste_comp,
      'fabricacion_consumo', 'orden_fabricacion', v_of.id, 'Consumo OF ' || v_of.codigo, auth.uid()
    );

    insert into public.trazabilidad_consumos (
      organizacion_id, orden_fabricacion_id, lote_final_id,
      articulo_componente_id, lote_componente_id, cantidad_consumida, creado_por
    ) values (
      v_of.organizacion_id, v_of.id, v_lote_salida,
      v_comp.componente_articulo_id, v_lote_comp, v_comp.cantidad_con_merma, auth.uid()
    );
  end loop;

  -- Entrada del producto terminado
  insert into public.movimientos_stock (
    organizacion_id, articulo_id, variante_id, almacen_id, lote_id, cantidad, coste_unitario,
    tipo, origen_tipo, origen_id, notas, creado_por
  ) values (
    v_of.organizacion_id, v_of.articulo_id, v_of.variante_id, v_of.almacen_destino_id, v_lote_salida,
    v_of.cantidad, round(v_coste_total / v_of.cantidad, 4),
    'fabricacion_entrada', 'orden_fabricacion', v_of.id, 'Fabricación OF ' || v_of.codigo, auth.uid()
  );

  update public.ordenes_fabricacion
  set estado = 'terminada', lote_salida_id = v_lote_salida, fecha_fin = now(), actualizado_en = now()
  where id = v_of.id;

  return v_lote_salida;
end;
$$;

-- 5. Trazabilidad hacia atrás (de un lote fabricado a sus lotes de componentes)
create or replace function public.fn_trazabilidad_hacia_atras(p_lote_id uuid)
returns table (
  orden_codigo          text,
  componente_referencia text,
  componente_nombre     text,
  lote_componente       text,
  cantidad_consumida    numeric(14,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ofab.codigo as orden_codigo,
    a.referencia as componente_referencia,
    a.nombre as componente_nombre,
    coalesce(lc.codigo, 'SIN-LOTE') as lote_componente,
    tc.cantidad_consumida
  from public.trazabilidad_consumos tc
  join public.ordenes_fabricacion ofab on ofab.id = tc.orden_fabricacion_id
  join public.articulos a on a.id = tc.articulo_componente_id
  left join public.lotes lc on lc.id = tc.lote_componente_id
  where tc.lote_final_id = p_lote_id
    and (auth.uid() is null or public.fn_tiene_permiso(tc.organizacion_id, 'stock', 'ver'));
$$;

-- 6. Trazabilidad hacia delante (de un lote de componente a los lotes finales afectados)
create or replace function public.fn_trazabilidad_hacia_delante(p_lote_componente_id uuid)
returns table (
  orden_codigo        text,
  producto_referencia text,
  producto_nombre     text,
  lote_final          text,
  cantidad_consumida  numeric(14,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ofab.codigo as orden_codigo,
    a.referencia as producto_referencia,
    a.nombre as producto_nombre,
    coalesce(lf.codigo, 'SIN-LOTE') as lote_final,
    tc.cantidad_consumida
  from public.trazabilidad_consumos tc
  join public.ordenes_fabricacion ofab on ofab.id = tc.orden_fabricacion_id
  join public.articulos a on a.id = ofab.articulo_id
  left join public.lotes lf on lf.id = tc.lote_final_id
  where tc.lote_componente_id = p_lote_componente_id
    and (auth.uid() is null or public.fn_tiene_permiso(tc.organizacion_id, 'stock', 'ver'));
$$;
