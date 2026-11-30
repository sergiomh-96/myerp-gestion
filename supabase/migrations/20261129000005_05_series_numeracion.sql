-- =============================================================================
-- 05: Series de numeración y reserva correlativa sin huecos
-- =============================================================================

create type public.tipo_documento_serie as enum (
  'presupuesto',
  'pedido',
  'albaran',
  'factura',
  'rectificativa',
  'simplificada',
  'pedido_compra',
  'orden_fabricacion'
);

create table public.series_numeracion (
  id               text primary key default public.fn_gen_id6(),
  organizacion_id  text not null references public.organizaciones(id) on delete cascade,
  emisor_id        text not null references public.emisores(id) on delete cascade,
  tipo_documento   public.tipo_documento_serie not null,
  codigo           text not null,
  nombre           text not null,
  prefijo          text not null,
  ejercicio        integer not null check (ejercicio between 2000 and 2100),
  siguiente_numero integer not null default 1 check (siguiente_numero >= 1),
  digitos          integer not null default 4 check (digitos between 1 and 10),
  por_defecto      boolean not null default false,
  activa           boolean not null default true,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  creado_por       uuid references auth.users(id) default auth.uid(),
  eliminado_en     timestamptz,
  unique (emisor_id, codigo, ejercicio)
);

create index idx_series_organizacion on public.series_numeracion (organizacion_id);
create index idx_series_emisor on public.series_numeracion (emisor_id);

-- Solo una serie por defecto activa por emisor, tipo y ejercicio
create unique index idx_series_una_por_defecto
  on public.series_numeracion (emisor_id, tipo_documento, ejercicio)
  where por_defecto = true and eliminado_en is null;

create trigger trg_series_actualizado
  before update on public.series_numeracion
  for each row execute function public.fn_set_actualizado_en();

-- RLS
alter table public.series_numeracion enable row level security;

create policy series_select on public.series_numeracion
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id) and public.fn_puede_emisor(emisor_id));

create policy series_insert on public.series_numeracion
  for insert to authenticated
  with check (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear')
    and public.fn_puede_emisor(emisor_id)
  );

create policy series_update on public.series_numeracion
  for update to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar')
    and public.fn_puede_emisor(emisor_id)
  )
  with check (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar')
    and public.fn_puede_emisor(emisor_id)
  );

create policy series_delete on public.series_numeracion
  for delete to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar')
    and public.fn_puede_emisor(emisor_id)
  );

-- Reserva atómica de número correlativo con bloqueo de fila (FOR UPDATE)
create or replace function public.fn_reservar_numero(p_serie_id text)
returns table (numero integer, codigo_formateado text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_serie public.series_numeracion%rowtype;
  v_num   integer;
begin
  select * into v_serie
  from public.series_numeracion
  where id = p_serie_id
    and eliminado_en is null
  for update;

  if not found then
    raise exception 'Serie de numeración no encontrada: %', p_serie_id;
  end if;

  if not v_serie.activa then
    raise exception 'La serie % está inactiva', v_serie.codigo;
  end if;

  -- Si se llama desde un usuario autenticado, validar pertenencia y emisor
  if auth.uid() is not null then
    if not (public.fn_es_miembro(v_serie.organizacion_id) and public.fn_puede_emisor(v_serie.emisor_id)) then
      raise exception 'Sin permiso sobre la serie %', p_serie_id;
    end if;
  end if;

  v_num := v_serie.siguiente_numero;

  update public.series_numeracion
  set siguiente_numero = v_num + 1,
      actualizado_en = now()
  where id = p_serie_id;

  numero := v_num;
  codigo_formateado := v_serie.prefijo || lpad(v_num::text, v_serie.digitos, '0');
  return next;
end;
$$;
