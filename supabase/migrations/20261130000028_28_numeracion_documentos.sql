-- =============================================================================
-- 28: Numeración correlativa YYYY-01000 (Año + '-' + 5 dígitos desde 01000)
-- =============================================================================

alter table public.series_numeracion
  alter column siguiente_numero set default 1000,
  alter column digitos set default 5;

-- Actualizar series existentes al nuevo formato YYYY-01000
update public.series_numeracion
set
  prefijo = ejercicio::text || '-',
  digitos = 5,
  siguiente_numero = greatest(siguiente_numero, 1000),
  actualizado_en = now()
where eliminado_en is null;

-- Actualizar fn_reservar_numero para garantizar formato YYYY-01000 (5 dígitos)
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

  if auth.uid() is not null then
    if not (public.fn_es_miembro(v_serie.organizacion_id) and public.fn_puede_emisor(v_serie.emisor_id)) then
      raise exception 'Sin permiso sobre la serie %', p_serie_id;
    end if;
  end if;

  v_num := greatest(v_serie.siguiente_numero, 1000);

  update public.series_numeracion
  set siguiente_numero = v_num + 1,
      actualizado_en = now()
  where id = p_serie_id;

  numero := v_num;
  codigo_formateado := v_serie.ejercicio::text || '-' || lpad(v_num::text, greatest(v_serie.digitos, 5), '0');
  return next;
end;
$$;

-- Actualizar fn_emitir_factura para autocrear la serie YYYY-01000 si no existe
create or replace function public.fn_emitir_factura(p_documento_id text)
returns public.documentos_venta
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc         public.documentos_venta%rowtype;
  v_serie_id    text;
  v_ejercicio   integer;
  v_num         integer;
  v_cod         text;
  v_emisor      public.emisores%rowtype;
  v_cliente     public.clientes%rowtype;
  v_prev_seq    bigint;
  v_prev_hash   text;
  v_payload     text;
  v_hash        text;
  v_lineas_cnt  integer;
  v_venc_fecha  date;
begin
  select * into v_doc
  from public.documentos_venta
  where id = p_documento_id
    and eliminado_en is null
  for update;

  if not found then
    raise exception 'Documento no encontrado';
  end if;

  if auth.uid() is not null then
    if not (
      public.fn_tiene_permiso(v_doc.organizacion_id, 'facturacion', 'emitir')
      and public.fn_puede_emisor(v_doc.emisor_id)
    ) then
      raise exception 'Sin permiso para emitir facturas en este emisor';
    end if;
  end if;

  if v_doc.estado <> 'borrador' then
    raise exception 'Solo se pueden emitir documentos en estado borrador';
  end if;

  select count(*) into v_lineas_cnt
  from public.documento_lineas
  where documento_id = p_documento_id and eliminado_en is null and not es_texto and not es_opcional;

  if v_lineas_cnt = 0 then
    raise exception 'No se puede emitir una factura sin líneas facturables';
  end if;

  v_doc := public.fn_calcular_documento(p_documento_id);
  v_ejercicio := extract(year from v_doc.fecha_emision)::integer;

  v_serie_id := v_doc.serie_id;
  if v_serie_id is null then
    select id into v_serie_id
    from public.series_numeracion
    where emisor_id = v_doc.emisor_id
      and tipo_documento = v_doc.tipo::text::public.tipo_documento_serie
      and ejercicio = v_ejercicio
      and activa = true
      and eliminado_en is null
    order by por_defecto desc, creado_en asc
    limit 1;
  end if;

  if v_serie_id is null then
    insert into public.series_numeracion (
      organizacion_id, emisor_id, tipo_documento, codigo, nombre, prefijo,
      ejercicio, siguiente_numero, digitos, por_defecto, activa
    ) values (
      v_doc.organizacion_id,
      v_doc.emisor_id,
      v_doc.tipo::text::public.tipo_documento_serie,
      upper(left(v_doc.tipo::text, 3)),
      initcap(v_doc.tipo::text) || ' ' || v_ejercicio::text,
      v_ejercicio::text || '-',
      v_ejercicio,
      1000,
      5,
      true,
      true
    )
    returning id into v_serie_id;
  end if;

  select r.numero, r.codigo_formateado
  into v_num, v_cod
  from public.fn_reservar_numero(v_serie_id) r;

  select * into v_emisor from public.emisores where id = v_doc.emisor_id;
  if v_doc.cliente_id is not null then
    select * into v_cliente from public.clientes where id = v_doc.cliente_id;
  end if;

  update public.documentos_venta
  set
    serie_id = v_serie_id,
    numero = v_num,
    codigo_formateado = v_cod,
    estado = 'emitida',
    snapshot_emisor = jsonb_build_object(
      'nif', v_emisor.nif,
      'nombre_fiscal', v_emisor.nombre_fiscal,
      'direccion', v_emisor.direccion,
      'ciudad', v_emisor.ciudad,
      'codigo_postal', v_emisor.codigo_postal,
      'iban', v_emisor.iban,
      'pie_legal', v_emisor.pie_legal
    ),
    snapshot_cliente = case when v_doc.cliente_id is not null then jsonb_build_object(
      'nif', v_cliente.nif,
      'nombre', v_cliente.nombre,
      'email', v_cliente.email
    ) else null end,
    actualizado_en = now()
  where id = p_documento_id
  returning * into v_doc;

  select secuencia, hash_actual
  into v_prev_seq, v_prev_hash
  from public.registros_facturacion
  where emisor_id = v_doc.emisor_id
  order by secuencia desc
  limit 1;

  v_prev_seq := coalesce(v_prev_seq, 0) + 1;
  v_payload := concat_ws('|',
    v_emisor.nif,
    v_cod,
    to_char(v_doc.fecha_emision, 'YYYY-MM-DD'),
    v_doc.tipo::text,
    trim(to_char(v_doc.cuota_iva + v_doc.cuota_recargo, 'FM999999990.00')),
    trim(to_char(v_doc.total, 'FM999999990.00')),
    coalesce(v_prev_hash, '')
  );
  v_hash := encode(extensions.digest(v_payload, 'sha256'), 'hex');

  insert into public.registros_facturacion (
    organizacion_id, emisor_id, documento_id, secuencia, tipo_registro,
    nif_emisor, numero_factura, fecha_expedicion, cuota_total, importe_total,
    hash_anterior, hash_actual, payload_canonico
  ) values (
    v_doc.organizacion_id, v_doc.emisor_id, v_doc.id, v_prev_seq, 'alta',
    v_emisor.nif, v_cod, v_doc.fecha_emision, v_doc.cuota_iva + v_doc.cuota_recargo, v_doc.total,
    v_prev_hash, v_hash, v_payload
  );

  if v_doc.tipo in ('factura', 'simplificada') and v_doc.total > 0 then
    v_venc_fecha := coalesce(v_doc.fecha_vencimiento, v_doc.fecha_emision + 30);
    insert into public.vencimientos (
      organizacion_id, emisor_id, tipo, documento_venta_id, cliente_id,
      concepto, fecha_vencimiento, importe, estado
    ) values (
      v_doc.organizacion_id, v_doc.emisor_id, 'cobro', v_doc.id, v_doc.cliente_id,
      'Factura ' || v_cod, v_venc_fecha, v_doc.total, 'pendiente'
    );
  end if;

  return v_doc;
end;
$$;
