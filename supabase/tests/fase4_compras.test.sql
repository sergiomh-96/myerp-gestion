begin;
select plan(3);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  v_org    text;
  v_emisor text;
  v_alm    text;
  v_prov   text;
  v_art    text;
  v_ped    text;
begin
  select id into v_org from public.organizaciones limit 1;
  select id into v_emisor from public.emisores limit 1;

  insert into public.almacenes (organizacion_id, codigo, nombre)
  values (v_org, 'ALM-F4', 'Almacén Compras') returning id into v_alm;

  insert into public.proveedores (organizacion_id, nombre, nif)
  values (v_org, 'Componentes Shenzhen SL', 'B99887766') returning id into v_prov;

  insert into public.articulos (organizacion_id, referencia, nombre, tipo, stock_minimo)
  values (v_org, 'F4-CHIP', 'Chip WiFi ESP32', 'componente', 50) returning id into v_art;

  -- Sin stock: reposición sugerida debe pedir 50 uds
  insert into public.pedidos_compra (organizacion_id, emisor_id, proveedor_id, almacen_destino_id, codigo)
  values (v_org, v_emisor, v_prov, v_alm, 'PC-2026-001') returning id into v_ped;

  insert into public.pedidos_compra_lineas (organizacion_id, pedido_compra_id, articulo_id, descripcion, cantidad_pedida, coste_unitario)
  values (v_org, v_ped, v_art, 'Chip WiFi ESP32', 60, 2.80);

  perform public.fn_recibir_pedido_compra(v_ped, 'LOTE-ESP32-F4');
end;
$$;

select is(
  (select fisico from public.existencias e join public.articulos a on a.id = e.articulo_id where a.referencia = 'F4-CHIP'),
  60.0000::numeric(14,4),
  'Recepción de pedido de compra suma 60 uds al almacén'
);

select is(
  (select coste_compra from public.articulos_costes ac join public.articulos a on a.id = ac.articulo_id where a.referencia = 'F4-CHIP'),
  2.8000::numeric(14,4),
  'Recepción actualiza el coste_compra del artículo'
);

select is(
  (select count(*)::int from public.fn_reposicion_sugerida((select id from public.organizaciones limit 1)) where referencia = 'F4-CHIP'),
  0,
  'Tras recibir 60 uds (mínimo 50), el artículo desaparece de la reposición sugerida'
);

select * from finish();
rollback;
