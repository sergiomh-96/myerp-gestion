begin;
select plan(6);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

-- Flujo completo: Presupuesto -> Factura -> Emisión -> Inmutabilidad -> Hash encadenado -> Cobro parcial y total
do $$
declare
  v_org     uuid;
  v_emisor  uuid;
  v_cliente uuid;
  v_pres    uuid;
  v_fact    uuid;
  v_emitida public.documentos_venta%rowtype;
  v_venc    uuid;
begin
  select id into v_org from public.organizaciones limit 1;
  select id into v_emisor from public.emisores where nif = '12345678Z' limit 1;

  insert into public.clientes (organizacion_id, nombre, nif)
  values (v_org, 'Cliente Prueba Fiscal SL', 'B12345674')
  returning id into v_cliente;

  -- Presupuesto: 2 uds a 100 EUR, dto 10% -> base 180.00, IVA 21% = 37.80, IRPF 15% = 27.00, Total = 190.80
  insert into public.documentos_venta (
    organizacion_id, emisor_id, cliente_id, tipo, aplica_irpf, irpf_pct
  ) values (
    v_org, v_emisor, v_cliente, 'presupuesto', true, 15
  ) returning id into v_pres;

  insert into public.documento_lineas (
    organizacion_id, documento_id, descripcion, cantidad, precio_unitario, descuento_pct, iva_pct
  ) values (
    v_org, v_pres, 'Instalación domótica', 2, 100, 10, 21
  );

  v_fact := public.fn_convertir_documento(v_pres, 'factura');
  v_emitida := public.fn_emitir_factura(v_fact);

  select id into v_venc from public.vencimientos where documento_venta_id = v_emitida.id limit 1;
  perform public.fn_registrar_cobro_pago(v_venc, 100.00);
end;
$$;

select is(
  (select total from public.documentos_venta where tipo = 'factura' and estado = 'emitida' limit 1),
  190.80::numeric(14,2),
  'Total de factura con descuento 10%, IVA 21% e IRPF 15% = 190.80'
);

select is(
  (select codigo_formateado from public.documentos_venta where tipo = 'factura' and estado = 'emitida' limit 1),
  'F26-0001',
  'Numeración correlativa asignada al emitir'
);

select is(
  (select count(*)::int from public.registros_facturacion where codigo_factura = 'F26-0001' and length(hash_actual) = 64),
  1,
  'Registro de facturación con hash SHA-256 generado'
);

select is(
  (select estado::text from public.vencimientos where concepto like 'Factura F26-0001%' limit 1),
  'parcial',
  'Cobro parcial de 100.00 sobre 190.80 marca vencimiento como parcial'
);

-- Inmutabilidad: intentar modificar total de factura emitida debe fallar
select throws_ok(
  $$
    update public.documentos_venta set total = 0 where codigo_formateado = 'F26-0001'
  $$,
  null,
  null,
  'Trigger impide editar una factura emitida'
);

-- Inmutabilidad: intentar borrar líneas de factura emitida debe fallar
select throws_ok(
  $$
    delete from public.documento_lineas
    where documento_id = (select id from public.documentos_venta where codigo_formateado = 'F26-0001')
  $$,
  null,
  null,
  'Trigger impide borrar líneas de una factura emitida'
);

select * from finish();
rollback;
