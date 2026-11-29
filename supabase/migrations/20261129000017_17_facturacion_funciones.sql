-- =============================================================================
-- 17: Motor fiscal SQL, inmutabilidad de facturas, emisión atómica con hash
--     encadenado, conversión de documentos y cobros/pagos atómicos
-- =============================================================================

-- 1. Trigger de inmutabilidad en documentos_venta (Regla 02 / Verifactu)
create or replace function privado.trg_factura_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.tipo in ('factura', 'rectificativa', 'simplificada') and old.estado in ('emitida', 'anulada') then
    if tg_op = 'DELETE' then
      raise exception 'Prohibido eliminar una factura emitida (%)', old.codigo_formateado;
    end if;
    -- Permitimos únicamente guardar pdf_path o marcarla como anulada por rectificativa
    if new.estado is distinct from old.estado and new.estado = 'anulada' then
      return new;
    end if;
    if new.pdf_path is distinct from old.pdf_path
       and new.total = old.total
       and new.base_imponible = old.base_imponible
       and new.numero = old.numero
       and new.fecha_emision = old.fecha_emision then
      return new;
    end if;
    raise exception 'Factura emitida inmutable (%): crea una factura rectificativa para corregirla', old.codigo_formateado;
  end if;
  return new;
end;
$$;

create trigger trg_doc_venta_inmutable
  before update or delete on public.documentos_venta
  for each row execute function privado.trg_factura_inmutable();

create or replace function privado.trg_lineas_factura_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_doc public.documentos_venta%rowtype;
  v_id  uuid;
begin
  v_id := coalesce(new.documento_id, old.documento_id);
  select * into v_doc from public.documentos_venta where id = v_id;
  if v_doc.tipo in ('factura', 'rectificativa', 'simplificada') and v_doc.estado in ('emitida', 'anulada') then
    raise exception 'Prohibido modificar o eliminar líneas de una factura emitida (%)', v_doc.codigo_formateado;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger trg_doc_lineas_inmutable
  before insert or update or delete on public.documento_lineas
  for each row execute function privado.trg_lineas_factura_inmutable();

-- 2. Motor fiscal en servidor: fn_calcular_documento
create or replace function public.fn_calcular_documento(p_documento_id uuid)
returns public.documentos_venta
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc       public.documentos_venta%rowtype;
  v_bruto     numeric(14,2) := 0;
  v_dto       numeric(14,2) := 0;
  v_base      numeric(14,2) := 0;
  v_iva       numeric(14,2) := 0;
  v_rec       numeric(14,2) := 0;
  v_irpf      numeric(14,2) := 0;
  v_total     numeric(14,2) := 0;
begin
  select * into v_doc from public.documentos_venta where id = p_documento_id for update;
  if not found then
    raise exception 'Documento no encontrado: %', p_documento_id;
  end if;

  if v_doc.tipo in ('factura', 'rectificativa', 'simplificada') and v_doc.estado in ('emitida', 'anulada') then
    return v_doc;
  end if;

  -- Calcular cada línea no textual y no opcional
  update public.documento_lineas l
  set
    base_linea = case
      when l.es_texto or l.es_opcional then 0
      else round((l.cantidad * l.precio_unitario) * (1 - (l.descuento_pct / 100.0)), 2)
    end,
    cuota_iva = case
      when l.es_texto or l.es_opcional or v_doc.regimen_fiscal in ('exento', 'intracomunitario', 'exportacion') then 0
      else round(
        round((l.cantidad * l.precio_unitario) * (1 - (l.descuento_pct / 100.0)), 2) * (l.iva_pct / 100.0),
        2
      )
    end,
    cuota_recargo = case
      when l.es_texto or l.es_opcional or v_doc.regimen_fiscal <> 'recargo_equivalencia' then 0
      else round(
        round((l.cantidad * l.precio_unitario) * (1 - (l.descuento_pct / 100.0)), 2) * (l.recargo_pct / 100.0),
        2
      )
    end
  where l.documento_id = p_documento_id and l.eliminado_en is null;

  update public.documento_lineas l
  set total_linea = round(l.base_linea + l.cuota_iva + l.cuota_recargo, 2)
  where l.documento_id = p_documento_id and l.eliminado_en is null;

  -- Regenerar desglose de impuestos
  delete from public.documento_impuestos where documento_id = p_documento_id;

  insert into public.documento_impuestos (
    organizacion_id, documento_id, iva_pct, recargo_pct, base_imponible, cuota_iva, cuota_recargo
  )
  select
    v_doc.organizacion_id,
    p_documento_id,
    case when v_doc.regimen_fiscal in ('exento', 'intracomunitario', 'exportacion') then 0 else l.iva_pct end,
    case when v_doc.regimen_fiscal = 'recargo_equivalencia' then l.recargo_pct else 0 end,
    coalesce(sum(l.base_linea), 0),
    coalesce(sum(l.cuota_iva), 0),
    coalesce(sum(l.cuota_recargo), 0)
  from public.documento_lineas l
  where l.documento_id = p_documento_id
    and l.eliminado_en is null
    and not l.es_texto
    and not l.es_opcional
  group by 3, 4;

  -- Agregar totales de cabecera
  select
    coalesce(sum(round(l.cantidad * l.precio_unitario, 2)), 0),
    coalesce(sum(l.base_linea), 0),
    coalesce(sum(l.cuota_iva), 0),
    coalesce(sum(l.cuota_recargo), 0)
  into v_bruto, v_base, v_iva, v_rec
  from public.documento_lineas l
  where l.documento_id = p_documento_id
    and l.eliminado_en is null
    and not l.es_texto
    and not l.es_opcional;

  v_dto := round(v_bruto - v_base, 2);
  v_irpf := case when v_doc.aplica_irpf then round(v_base * (v_doc.irpf_pct / 100.0), 2) else 0 end;
  v_total := round(v_base + v_iva + v_rec - v_irpf, 2);

  update public.documentos_venta
  set
    subtotal_bruto = v_bruto,
    total_descuento = v_dto,
    base_imponible = v_base,
    total_iva = v_iva,
    total_recargo = v_rec,
    total_irpf = v_irpf,
    total = v_total,
    actualizado_en = now()
  where id = p_documento_id
  returning * into v_doc;

  return v_doc;
end;
$$;

-- 3. Emisión atómica de factura con numeración sin huecos, vencimientos y hash encadenado
create or replace function public.fn_emitir_factura(p_documento_id uuid)
returns public.documentos_venta
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc         public.documentos_venta%rowtype;
  v_emisor      public.emisores%rowtype;
  v_cliente     public.clientes%rowtype;
  v_serie_id    uuid;
  v_num         integer;
  v_cod         text;
  v_lineas_cnt  integer;
  v_prev_seq    bigint;
  v_prev_hash   text;
  v_new_hash    text;
  v_qr          text;
  v_plazo_vencs jsonb;
  v_item        jsonb;
  v_acum        numeric(14,2) := 0;
  v_imp_venc    numeric(14,2);
  v_idx         integer := 0;
  v_len         integer;
begin
  select * into v_doc from public.documentos_venta where id = p_documento_id for update;
  if not found then
    raise exception 'Documento no encontrado';
  end if;

  if auth.uid() is not null and not (
    public.fn_tiene_permiso(v_doc.organizacion_id, 'facturacion', 'emitir')
    and public.fn_puede_emisor(v_doc.emisor_id)
  ) then
    raise exception 'Sin permiso para emitir facturas en este emisor';
  end if;

  if v_doc.tipo not in ('factura', 'rectificativa', 'simplificada') then
    raise exception 'Solo se pueden emitir facturas, rectificativas o simplificadas';
  end if;

  if v_doc.estado <> 'borrador' then
    raise exception 'El documento ya fue emitido o no está en borrador';
  end if;

  select count(*) into v_lineas_cnt
  from public.documento_lineas
  where documento_id = p_documento_id and eliminado_en is null and not es_texto and not es_opcional;

  if v_lineas_cnt = 0 then
    raise exception 'No se puede emitir una factura sin líneas facturables';
  end if;

  -- Recalcular totales en servidor
  v_doc := public.fn_calcular_documento(p_documento_id);

  -- Resolver serie por defecto si no venía informada
  v_serie_id := v_doc.serie_id;
  if v_serie_id is null then
    select id into v_serie_id
    from public.series_numeracion
    where emisor_id = v_doc.emisor_id
      and tipo_documento = v_doc.tipo::text::public.tipo_documento_serie
      and ejercicio = extract(year from v_doc.fecha_emision)::integer
      and activa = true
      and eliminado_en is null
    order by por_defecto desc, creado_en asc
    limit 1;
  end if;

  if v_serie_id is null then
    raise exception 'No existe serie activa para % en el ejercicio %', v_doc.tipo, extract(year from v_doc.fecha_emision);
  end if;

  -- Reservar número correlativo atómico (FOR UPDATE)
  select r.numero, r.codigo_formateado
  into v_num, v_cod
  from public.fn_reservar_numero(v_serie_id) r;

  -- Congelar snapshots de emisor y cliente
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

  -- Registro encadenado SHA-256 (preparado para Verifactu)
  select secuencia, hash_actual
  into v_prev_seq, v_prev_hash
  from public.registros_facturacion
  where emisor_id = v_doc.emisor_id
  order by secuencia desc
  limit 1;

  v_prev_seq := coalesce(v_prev_seq, 0) + 1;
  v_new_hash := encode(
    extensions.digest(
      concat_ws('|', v_emisor.nif, v_cod, v_doc.fecha_emision::text, v_doc.total::text, coalesce(v_prev_hash, 'GENESIS')),
      'sha256'
    ),
    'hex'
  );
  v_qr := concat('NIF=', v_emisor.nif, '&NUM=', v_cod, '&FECHA=', v_doc.fecha_emision::text, '&IMP=', v_doc.total::text, '&HASH=', left(v_new_hash, 16));

  insert into public.registros_facturacion (
    organizacion_id, emisor_id, documento_id, secuencia, codigo_factura,
    fecha_emision, total_factura, hash_anterior, hash_actual, qr_payload
  ) values (
    v_doc.organizacion_id, v_doc.emisor_id, v_doc.id, v_prev_seq, v_cod,
    v_doc.fecha_emision, v_doc.total, v_prev_hash, v_new_hash, v_qr
  );

  -- Generar vencimientos según plazo de pago (si total > 0)
  if v_doc.total > 0 then
    select vencimientos into v_plazo_vencs
    from public.plazos_pago
    where id = v_doc.plazo_pago_id;

    if v_plazo_vencs is null or jsonb_array_length(v_plazo_vencs) = 0 then
      v_plazo_vencs := '[{"dias": 0, "porcentaje": 100}]'::jsonb;
    end if;

    v_len := jsonb_array_length(v_plazo_vencs);
    for v_item in select * from jsonb_array_elements(v_plazo_vencs)
    loop
      v_idx := v_idx + 1;
      if v_idx = v_len then
        v_imp_venc := round(v_doc.total - v_acum, 2);
      else
        v_imp_venc := round(v_doc.total * ((v_item ->> 'porcentaje')::numeric / 100.0), 2);
        v_acum := v_acum + v_imp_venc;
      end if;

      insert into public.vencimientos (
        organizacion_id, emisor_id, tipo, documento_venta_id, cliente_id,
        concepto, fecha_vencimiento, importe, creado_por
      ) values (
        v_doc.organizacion_id, v_doc.emisor_id, 'cobro', v_doc.id, v_doc.cliente_id,
        'Factura ' || v_cod || ' (' || v_idx || '/' || v_len || ')',
        v_doc.fecha_emision + ((v_item ->> 'dias')::integer),
        v_imp_venc, auth.uid()
      );
    end loop;
  end if;

  return v_doc;
end;
$$;

-- 4. Conversión encadenada Presupuesto -> Pedido -> Albarán -> Factura
create or replace function public.fn_convertir_documento(
  p_origen_id    uuid,
  p_tipo_destino public.tipo_documento_venta
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig   public.documentos_venta%rowtype;
  v_new_id uuid;
begin
  select * into v_orig from public.documentos_venta where id = p_origen_id and eliminado_en is null;
  if not found then
    raise exception 'Documento origen no encontrado';
  end if;

  insert into public.documentos_venta (
    organizacion_id, emisor_id, cliente_id, tipo, estado, fecha_emision,
    divisa, forma_pago_id, plazo_pago_id, regimen_fiscal, aplica_irpf, irpf_pct,
    observaciones, documento_origen_id, creado_por
  ) values (
    v_orig.organizacion_id, v_orig.emisor_id, v_orig.cliente_id, p_tipo_destino, 'borrador', current_date,
    v_orig.divisa, v_orig.forma_pago_id, v_orig.plazo_pago_id, v_orig.regimen_fiscal, v_orig.aplica_irpf, v_orig.irpf_pct,
    v_orig.observaciones, v_orig.id, auth.uid()
  ) returning id into v_new_id;

  insert into public.documento_lineas (
    organizacion_id, documento_id, articulo_id, variante_id, descripcion,
    es_texto, es_opcional, cantidad, unidad, precio_unitario, descuento_pct,
    iva_pct, recargo_pct, orden, creado_por
  )
  select
    organizacion_id, v_new_id, articulo_id, variante_id, descripcion,
    es_texto, es_opcional, cantidad, unidad, precio_unitario, descuento_pct,
    iva_pct, recargo_pct, orden, auth.uid()
  from public.documento_lineas
  where documento_id = v_orig.id and eliminado_en is null and not es_opcional;

  perform public.fn_calcular_documento(v_new_id);
  return v_new_id;
end;
$$;

-- 5. Registrar cobro o pago atómicamente actualizando estado del vencimiento
create or replace function public.fn_registrar_cobro_pago(
  p_vencimiento_id     uuid,
  p_importe            numeric,
  p_fecha              date default current_date,
  p_cuenta_bancaria_id uuid default null,
  p_forma_pago_id      uuid default null,
  p_referencia         text default null
)
returns public.vencimientos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venc   public.vencimientos%rowtype;
  v_pagado numeric(14,2);
  v_estado public.estado_vencimiento;
begin
  select * into v_venc from public.vencimientos where id = p_vencimiento_id for update;
  if not found then
    raise exception 'Vencimiento no encontrado';
  end if;

  if auth.uid() is not null and not (
    public.fn_tiene_permiso(v_venc.organizacion_id, 'finanzas', 'crear')
    and public.fn_puede_emisor(v_venc.emisor_id)
  ) then
    raise exception 'Sin permiso para registrar cobros/pagos';
  end if;

  if p_importe <= 0 then
    raise exception 'El importe debe ser positivo';
  end if;

  insert into public.cobros_pagos (
    organizacion_id, emisor_id, vencimiento_id, cuenta_bancaria_id,
    forma_pago_id, tipo, fecha, importe, referencia, creado_por
  ) values (
    v_venc.organizacion_id, v_venc.emisor_id, v_venc.id, p_cuenta_bancaria_id,
    p_forma_pago_id, v_venc.tipo, p_fecha, round(p_importe, 2), p_referencia, auth.uid()
  );

  v_pagado := round(v_venc.importe_pagado + p_importe, 2);
  if v_pagado >= v_venc.importe then
    v_estado := 'cobrado';
  else
    v_estado := 'parcial';
  end if;

  update public.vencimientos
  set importe_pagado = v_pagado, estado = v_estado, actualizado_en = now()
  where id = p_vencimiento_id
  returning * into v_venc;

  return v_venc;
end;
$$;
