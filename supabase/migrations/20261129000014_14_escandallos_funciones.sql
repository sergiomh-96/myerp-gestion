-- =============================================================================
-- 14: Funciones SQL de escandallos (detección de ciclos, explosión multinivel,
--     dónde se usa, coste calculado y versionado)
-- =============================================================================

-- 1. Trigger de detección de ciclos al insertar o actualizar escandallo_lineas
create or replace function privado.trg_escandallo_sin_ciclos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_articulo_padre uuid;
  v_hay_ciclo      boolean;
begin
  select articulo_id into v_articulo_padre
  from public.escandallos
  where id = new.escandallo_id;

  if v_articulo_padre = new.componente_articulo_id then
    raise exception 'Ciclo detectado: un artículo no puede contenerse a sí mismo en su escandallo';
  end if;

  with recursive arbol(articulo_id, profundidad) as (
    select new.componente_articulo_id, 1
    union all
    select el.componente_articulo_id, a.profundidad + 1
    from arbol a
    join public.escandallos e
      on e.articulo_id = a.articulo_id
     and e.eliminado_en is null
     and e.estado in ('vigente', 'borrador')
    join public.escandallo_lineas el
      on el.escandallo_id = e.id
     and el.eliminado_en is null
    where a.profundidad < 20
  )
  select exists (
    select 1 from arbol where articulo_id = v_articulo_padre
  ) into v_hay_ciclo;

  if v_hay_ciclo then
    raise exception 'Ciclo detectado en el árbol de escandallos para el artículo %', v_articulo_padre;
  end if;

  return new;
end;
$$;

create trigger trg_escandallo_lineas_sin_ciclos
  before insert or update of componente_articulo_id, escandallo_id
  on public.escandallo_lineas
  for each row execute function privado.trg_escandallo_sin_ciclos();

-- 2. Explosión multinivel de materiales con mermas acumuladas
create or replace function public.fn_explotar_escandallo(
  p_escandallo_id uuid,
  p_cantidad      numeric default 1,
  p_variante_id   uuid default null
)
returns table (
  nivel                  integer,
  componente_articulo_id uuid,
  componente_variante_id uuid,
  referencia             text,
  nombre                 text,
  tipo                   public.tipo_articulo,
  unidad                 text,
  cantidad_neta          numeric(14,4),
  cantidad_con_merma     numeric(14,4),
  es_hoja                boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive explosion as (
    -- Nivel 1: líneas directas del escandallo raíz
    select
      1 as nivel,
      el.componente_articulo_id,
      el.componente_variante_id,
      el.unidad,
      round((el.cantidad / e.cantidad_base) * p_cantidad, 4)::numeric(14,4) as cantidad_neta,
      round(((el.cantidad / e.cantidad_base) * p_cantidad) * (1 + (el.merma_pct / 100.0)), 4)::numeric(14,4) as cantidad_con_merma,
      array[e.articulo_id, el.componente_articulo_id] as camino
    from public.escandallos e
    join public.escandallo_lineas el
      on el.escandallo_id = e.id
     and el.eliminado_en is null
    where e.id = p_escandallo_id
      and e.eliminado_en is null
      and (auth.uid() is null or public.fn_tiene_permiso(e.organizacion_id, 'catalogo', 'ver'))
      and (
        cardinality(el.aplica_variantes) = 0
        or p_variante_id is null
        or p_variante_id = any(el.aplica_variantes)
      )

    union all

    -- Niveles siguientes: si el componente tiene un escandallo vigente, se explota
    select
      ex.nivel + 1 as nivel,
      el2.componente_articulo_id,
      el2.componente_variante_id,
      el2.unidad,
      round((el2.cantidad / e2.cantidad_base) * ex.cantidad_con_merma, 4)::numeric(14,4) as cantidad_neta,
      round(((el2.cantidad / e2.cantidad_base) * ex.cantidad_con_merma) * (1 + (el2.merma_pct / 100.0)), 4)::numeric(14,4) as cantidad_con_merma,
      ex.camino || el2.componente_articulo_id as camino
    from explosion ex
    join public.escandallos e2
      on e2.articulo_id = ex.componente_articulo_id
     and (e2.variante_id is not distinct from ex.componente_variante_id or e2.variante_id is null)
     and e2.estado = 'vigente'
     and e2.eliminado_en is null
    join public.escandallo_lineas el2
      on el2.escandallo_id = e2.id
     and el2.eliminado_en is null
    where ex.nivel < 15
      and not (el2.componente_articulo_id = any(ex.camino))
  )
  select
    ex.nivel,
    ex.componente_articulo_id,
    ex.componente_variante_id,
    a.referencia,
    a.nombre,
    a.tipo,
    ex.unidad,
    ex.cantidad_neta,
    ex.cantidad_con_merma,
    not exists (
      select 1 from public.escandallos sub
      where sub.articulo_id = ex.componente_articulo_id
        and sub.estado = 'vigente'
        and sub.eliminado_en is null
    ) as es_hoja
  from explosion ex
  join public.articulos a on a.id = ex.componente_articulo_id
  order by ex.nivel, a.referencia;
$$;

-- 3. "Dónde se usa" un componente
create or replace function public.fn_donde_se_usa(p_articulo_id uuid)
returns table (
  escandallo_id       uuid,
  articulo_padre_id   uuid,
  referencia_padre    text,
  nombre_padre        text,
  version             integer,
  estado              public.estado_escandallo,
  cantidad            numeric(14,4),
  merma_pct           numeric(7,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.id as escandallo_id,
    e.articulo_id as articulo_padre_id,
    a.referencia as referencia_padre,
    a.nombre as nombre_padre,
    e.version,
    e.estado,
    el.cantidad,
    el.merma_pct
  from public.escandallo_lineas el
  join public.escandallos e on e.id = el.escandallo_id and e.eliminado_en is null
  join public.articulos a on a.id = e.articulo_id and a.eliminado_en is null
  where el.componente_articulo_id = p_articulo_id
    and el.eliminado_en is null
    and (auth.uid() is null or public.fn_tiene_permiso(e.organizacion_id, 'catalogo', 'ver'))
  order by a.referencia, e.version desc;
$$;

-- 4. Cálculo de coste del escandallo (materiales hoja con mermas + operaciones + indirecto)
create or replace function public.fn_calcular_coste_escandallo(p_escandallo_id uuid)
returns table (
  coste_materiales  numeric(14,4),
  coste_operaciones numeric(14,4),
  coste_indirecto   numeric(14,4),
  coste_unitario    numeric(14,4)
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_esc             public.escandallos%rowtype;
  v_mat             numeric(14,4) := 0;
  v_ops             numeric(14,4) := 0;
  v_ind             numeric(14,4) := 0;
  v_total           numeric(14,4) := 0;
begin
  select * into v_esc
  from public.escandallos
  where id = p_escandallo_id and eliminado_en is null;

  if not found then
    raise exception 'Escandallo no encontrado: %', p_escandallo_id;
  end if;

  if auth.uid() is not null and not public.fn_tiene_permiso(v_esc.organizacion_id, 'catalogo', 'ver_costes') then
    raise exception 'Sin permiso para calcular costes de escandallo';
  end if;

  -- Sumar coste de todos los componentes hoja explotados para 1 unidad
  select coalesce(sum(
    round(
      ex.cantidad_con_merma * coalesce(ac.coste_medio, ac.coste_escandallo, ac.coste_compra, 0),
      4
    )
  ), 0)::numeric(14,4)
  into v_mat
  from public.fn_explotar_escandallo(p_escandallo_id, 1, v_esc.variante_id) ex
  left join public.articulos_costes ac
    on ac.articulo_id = ex.componente_articulo_id
   and (ac.variante_id is not distinct from ex.componente_variante_id or ac.variante_id is null)
   and ac.eliminado_en is null
  where ex.es_hoja = true;

  -- Sumar operaciones (tiempo_minutos / 60 * coste_hora) / cantidad_base
  select coalesce(sum(
    round(((op.tiempo_minutos / 60.0) * op.coste_hora) / v_esc.cantidad_base, 4)
  ), 0)::numeric(14,4)
  into v_ops
  from public.escandallo_operaciones op
  where op.escandallo_id = p_escandallo_id
    and op.eliminado_en is null;

  v_ind := round(v_esc.coste_indirecto / v_esc.cantidad_base, 4);
  v_total := round(v_mat + v_ops + v_ind, 4);

  -- Guardar histórico
  insert into public.escandallo_costes_historico (
    organizacion_id, escandallo_id, coste_materiales, coste_operaciones, coste_indirecto, coste_unitario, creado_por
  ) values (
    v_esc.organizacion_id, v_esc.id, v_mat, v_ops, v_ind, v_total, auth.uid()
  );

  -- Actualizar articulos_costes si es vigente o el único escandallo
  insert into public.articulos_costes (organizacion_id, articulo_id, variante_id, coste_escandallo, creado_por)
  values (v_esc.organizacion_id, v_esc.articulo_id, v_esc.variante_id, v_total, auth.uid())
  on conflict (articulo_id, coalesce(variante_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where eliminado_en is null
  do update set coste_escandallo = excluded.coste_escandallo, actualizado_en = now();

  coste_materiales := v_mat;
  coste_operaciones := v_ops;
  coste_indirecto := v_ind;
  coste_unitario := v_total;
  return next;
end;
$$;

-- 5. Crear nueva versión duplicando líneas y operaciones sin perder historial
create or replace function public.fn_nueva_version_escandallo(p_escandallo_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig        public.escandallos%rowtype;
  v_next_ver    integer;
  v_new_id      uuid;
begin
  select * into v_orig
  from public.escandallos
  where id = p_escandallo_id and eliminado_en is null;

  if not found then
    raise exception 'Escandallo origen no encontrado';
  end if;

  if auth.uid() is not null and not public.fn_tiene_permiso(v_orig.organizacion_id, 'catalogo', 'crear') then
    raise exception 'Sin permiso para versionar escandallos';
  end if;

  select coalesce(max(version), 0) + 1 into v_next_ver
  from public.escandallos
  where articulo_id = v_orig.articulo_id
    and variante_id is not distinct from v_orig.variante_id
    and eliminado_en is null;

  insert into public.escandallos (
    organizacion_id, articulo_id, variante_id, version, estado, cantidad_base, coste_indirecto, notas, creado_por
  ) values (
    v_orig.organizacion_id, v_orig.articulo_id, v_orig.variante_id, v_next_ver, 'borrador',
    v_orig.cantidad_base, v_orig.coste_indirecto, v_orig.notas, auth.uid()
  ) returning id into v_new_id;

  insert into public.escandallo_lineas (
    organizacion_id, escandallo_id, componente_articulo_id, componente_variante_id,
    cantidad, unidad, merma_pct, opcional, aplica_variantes, orden, creado_por
  )
  select
    organizacion_id, v_new_id, componente_articulo_id, componente_variante_id,
    cantidad, unidad, merma_pct, opcional, aplica_variantes, orden, auth.uid()
  from public.escandallo_lineas
  where escandallo_id = v_orig.id and eliminado_en is null;

  insert into public.escandallo_operaciones (
    organizacion_id, escandallo_id, nombre, tiempo_minutos, coste_hora, orden, creado_por
  )
  select
    organizacion_id, v_new_id, nombre, tiempo_minutos, coste_hora, orden, auth.uid()
  from public.escandallo_operaciones
  where escandallo_id = v_orig.id and eliminado_en is null;

  return v_new_id;
end;
$$;
