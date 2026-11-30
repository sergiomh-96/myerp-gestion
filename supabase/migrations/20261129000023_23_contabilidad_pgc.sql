-- =============================================================================
-- 23: Contabilidad de partida doble (Plan General Contable español)
-- =============================================================================

create type public.naturaleza_cuenta_pgc as enum (
  'activo',
  'pasivo',
  'patrimonio',
  'gasto',
  'ingreso'
);

create table public.cuentas_contables (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  codigo          text not null,
  nombre          text not null,
  naturaleza      public.naturaleza_cuenta_pgc not null,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_cuentas_pgc_org on public.cuentas_contables (organizacion_id, codigo);

alter table public.cuentas_contables enable row level security;

create policy cuentas_pgc_select on public.cuentas_contables
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver'));
create policy cuentas_pgc_insert on public.cuentas_contables
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear'));
create policy cuentas_pgc_update on public.cuentas_contables
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar'));
create policy cuentas_pgc_delete on public.cuentas_contables
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar'));

create table public.asientos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  emisor_id       text not null references public.emisores(id),
  numero_asiento  integer not null,
  fecha           date not null,
  concepto        text not null,
  origen_tipo     text,
  origen_id       text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid()
);

create unique index idx_asientos_origen_unico
  on public.asientos (organizacion_id, origen_tipo, origen_id)
  where origen_tipo is not null and origen_id is not null;
create index idx_asientos_emisor on public.asientos (organizacion_id, emisor_id, fecha desc);

alter table public.asientos enable row level security;

create policy asientos_select on public.asientos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy asientos_insert on public.asientos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy asientos_update on public.asientos
  for update to authenticated using (false); -- Inmutable una vez contabilizado
create policy asientos_delete on public.asientos
  for delete to authenticated using (false);

create table public.apuntes (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  asiento_id      text not null references public.asientos(id) on delete cascade,
  cuenta_id       text not null references public.cuentas_contables(id),
  descripcion     text,
  debe            numeric(14,2) not null default 0 check (debe >= 0),
  haber           numeric(14,2) not null default 0 check (haber >= 0),
  check ((debe > 0 and haber = 0) or (haber > 0 and debe = 0))
);

create index idx_apuntes_asiento on public.apuntes (asiento_id);
create index idx_apuntes_cuenta on public.apuntes (cuenta_id);

alter table public.apuntes enable row level security;

create policy apuntes_select on public.apuntes
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver'));
create policy apuntes_insert on public.apuntes
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear'));
create policy apuntes_update on public.apuntes
  for update to authenticated using (false);
create policy apuntes_delete on public.apuntes
  for delete to authenticated using (false);

-- Constraint trigger diferido: valida SUM(debe) = SUM(haber) al cierre de transacción
create or replace function privado.trg_validar_partida_doble()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_asiento_id text;
  v_debe       numeric(14,2);
  v_haber      numeric(14,2);
begin
  v_asiento_id := coalesce(new.asiento_id, old.asiento_id);
  select coalesce(sum(debe), 0), coalesce(sum(haber), 0)
  into v_debe, v_haber
  from public.apuntes
  where asiento_id = v_asiento_id;

  if v_debe <> v_haber or v_debe <= 0 then
    raise exception 'Asiento % descuadrado (Partida Doble): DEBE=% HABER=%', v_asiento_id, v_debe, v_haber;
  end if;

  return null;
end;
$$;

create constraint trigger trg_apuntes_partida_doble
  after insert or update or delete on public.apuntes
  deferrable initially deferred
  for each row execute function privado.trg_validar_partida_doble();

-- Sembrar plan básico PGC español
create or replace function public.fn_sembrar_pgc(p_organizacion_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.cuentas_contables (organizacion_id, codigo, nombre, naturaleza) values
    (p_organizacion_id, '400',  'Proveedores',                                'pasivo'),
    (p_organizacion_id, '410',  'Acreedores por prestaciones de servicios',   'pasivo'),
    (p_organizacion_id, '430',  'Clientes',                                   'activo'),
    (p_organizacion_id, '472',  'Hacienda Pública, IVA soportado',            'activo'),
    (p_organizacion_id, '473',  'Hacienda Pública, retenciones y pagos cta',  'activo'),
    (p_organizacion_id, '4751', 'Hacienda Pública, acreedora retenciones',    'pasivo'),
    (p_organizacion_id, '477',  'Hacienda Pública, IVA repercutido',          'pasivo'),
    (p_organizacion_id, '570',  'Caja, euros',                                'activo'),
    (p_organizacion_id, '572',  'Bancos e instituciones de crédito',          'activo'),
    (p_organizacion_id, '600',  'Compras de mercaderías',                     'gasto'),
    (p_organizacion_id, '629',  'Otros servicios y gastos',                   'gasto'),
    (p_organizacion_id, '700',  'Ventas de mercaderías',                      'ingreso'),
    (p_organizacion_id, '705',  'Prestaciones de servicios',                  'ingreso')
  on conflict (organizacion_id, codigo) do nothing;
end;
$$;

-- Contabilizar una factura emitida (430 + 473 / 700 + 477)
create or replace function public.fn_contabilizar_factura_venta(p_documento_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc        public.documentos_venta%rowtype;
  v_asiento_id text;
  v_num        integer;
  v_c430       text;
  v_c700       text;
  v_c477       text;
  v_c473       text;
  v_iva_total  numeric(14,2);
begin
  select * into v_doc from public.documentos_venta where id = p_documento_id;
  if not found or v_doc.estado <> 'emitida' then
    raise exception 'Solo se contabilizan facturas emitidas';
  end if;

  if v_doc.total <= 0 then
    return null;
  end if;

  perform public.fn_sembrar_pgc(v_doc.organizacion_id);

  -- Idempotente: si ya existe asiento para esta factura, devolverlo
  select id into v_asiento_id
  from public.asientos
  where organizacion_id = v_doc.organizacion_id
    and origen_tipo = 'factura_venta'
    and origen_id = v_doc.id;
  if found then
    return v_asiento_id;
  end if;

  select id into v_c430 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '430';
  select id into v_c700 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '700';
  select id into v_c477 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '477';
  select id into v_c473 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '473';

  select coalesce(max(numero_asiento), 0) + 1 into v_num
  from public.asientos
  where organizacion_id = v_doc.organizacion_id and emisor_id = v_doc.emisor_id;

  insert into public.asientos (
    organizacion_id, emisor_id, numero_asiento, fecha, concepto, origen_tipo, origen_id, creado_por
  ) values (
    v_doc.organizacion_id, v_doc.emisor_id, v_num, v_doc.fecha_emision,
    'Factura emitida ' || coalesce(v_doc.codigo_formateado, v_doc.id::text),
    'factura_venta', v_doc.id, auth.uid()
  ) returning id into v_asiento_id;

  -- DEBE: 430 Clientes (total) + 473 Retenciones IRPF (si aplica)
  insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
  values (v_doc.organizacion_id, v_asiento_id, v_c430, 'Factura ' || v_doc.codigo_formateado, v_doc.total, 0);

  if v_doc.total_irpf > 0 then
    insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
    values (v_doc.organizacion_id, v_asiento_id, v_c473, 'Retención IRPF ' || v_doc.codigo_formateado, v_doc.total_irpf, 0);
  end if;

  -- HABER: 700 Ventas (base) + 477 IVA repercutido (IVA + Recargo)
  if v_doc.base_imponible > 0 then
    insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
    values (v_doc.organizacion_id, v_asiento_id, v_c700, 'Ventas ' || v_doc.codigo_formateado, 0, v_doc.base_imponible);
  end if;

  v_iva_total := round(v_doc.total_iva + v_doc.total_recargo, 2);
  if v_iva_total > 0 then
    insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
    values (v_doc.organizacion_id, v_asiento_id, v_c477, 'IVA repercutido ' || v_doc.codigo_formateado, 0, v_iva_total);
  end if;

  return v_asiento_id;
end;
$$;

-- Contabilizar en lote las facturas emitidas pendientes del emisor
create or replace function public.fn_generar_asientos_retroactivos(
  p_organizacion_id text,
  p_emisor_id       text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc   record;
  v_count integer := 0;
begin
  if auth.uid() is not null and not (
    public.fn_tiene_permiso(p_organizacion_id, 'finanzas', 'crear')
    and public.fn_puede_emisor(p_emisor_id)
  ) then
    raise exception 'Sin permiso para generar asientos contables';
  end if;

  perform public.fn_sembrar_pgc(p_organizacion_id);

  for v_doc in
    select d.id
    from public.documentos_venta d
    where d.organizacion_id = p_organizacion_id
      and d.emisor_id = p_emisor_id
      and d.estado = 'emitida'
      and d.total > 0
      and d.eliminado_en is null
      and not exists (
        select 1 from public.asientos a
        where a.organizacion_id = p_organizacion_id
          and a.origen_tipo = 'factura_venta'
          and a.origen_id = d.id
      )
    order by d.fecha_emision asc, d.creado_en asc
  loop
    perform public.fn_contabilizar_factura_venta(v_doc.id);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
