begin;
select plan(5);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  v_org      text;
  v_alm      text;
  v_prod     text;
  v_comp     text;
  v_esc      text;
  v_lote_c   text;
  v_of       text;
  v_lote_out text;
begin
  select id into v_org from public.organizaciones limit 1;

  insert into public.almacenes (organizacion_id, codigo, nombre)
  values (v_org, 'ALM-MAIN', 'Almacén Principal') returning id into v_alm;

  insert into public.articulos (organizacion_id, referencia, nombre, tipo, traza) values
    (v_org, 'F3-DISP', 'Dispositivo Domótico', 'ensamblado', 'lote') returning id into v_prod;
  insert into public.articulos (organizacion_id, referencia, nombre, tipo, traza) values
    (v_org, 'F3-PCB',  'PCB Base', 'componente', 'lote') returning id into v_comp;

  insert into public.lotes (organizacion_id, articulo_id, codigo)
  values (v_org, v_comp, 'LOTE-PCB-001') returning id into v_lote_c;

  -- Dos entradas de compra con distinto coste para probar coste medio ponderado:
  -- 10 uds a 10.00 + 10 uds a 20.00 => 20 uds, coste medio = 15.0000
  insert into public.movimientos_stock (organizacion_id, articulo_id, almacen_id, lote_id, cantidad, coste_unitario, tipo) values
    (v_org, v_comp, v_alm, v_lote_c, 10, 10.00, 'compra'),
    (v_org, v_comp, v_alm, v_lote_c, 10, 20.00, 'compra');

  insert into public.escandallos (organizacion_id, articulo_id, version, estado)
  values (v_org, v_prod, 1, 'vigente') returning id into v_esc;

  insert into public.escandallo_lineas (organizacion_id, escandallo_id, componente_articulo_id, cantidad)
  values (v_org, v_esc, v_comp, 2);

  insert into public.ordenes_fabricacion (organizacion_id, codigo, articulo_id, escandallo_id, cantidad, almacen_origen_id, almacen_destino_id)
  values (v_org, 'OF-2026-001', v_prod, v_esc, 5, v_alm, v_alm) returning id into v_of;

  v_lote_out := public.fn_terminar_orden_fabricacion(v_of, 'LOTE-DISP-2026A');
end;
$$;

-- 1. Coste medio del componente = 15.0000 y físico restante = 20 - 10 = 10.0000
select is(
  (select fisico from public.existencias e join public.articulos a on a.id = e.articulo_id where a.referencia = 'F3-PCB'),
  10.0000::numeric(14,4),
  'Existencias del componente descontadas correctamente tras fabricar (10 uds restantes)'
);

select is(
  (select coste_medio from public.existencias e join public.articulos a on a.id = e.articulo_id where a.referencia = 'F3-PCB'),
  15.0000::numeric(14,4),
  'Coste medio ponderado calculado correctamente (15.0000)'
);

-- 2. Producto terminado tiene 5 uds con coste medio 30.0000 (2 x 15)
select is(
  (select coste_medio from public.existencias e join public.articulos a on a.id = e.articulo_id where a.referencia = 'F3-DISP'),
  30.0000::numeric(14,4),
  'Coste medio del producto fabricado hereda el coste de sus componentes (30.0000)'
);

-- 3. Trazabilidad hacia atrás encuentra LOTE-PCB-001
select is(
  (select lote_componente from public.fn_trazabilidad_hacia_atras(
    (select id from public.lotes where codigo = 'LOTE-DISP-2026A')
  ) limit 1),
  'LOTE-PCB-001',
  'Trazabilidad hacia atrás localiza el lote de componente consumido'
);

-- 4. Inmutabilidad: intentar borrar un movimiento de stock debe fallar
select throws_ok(
  $$ delete from public.movimientos_stock $$,
  null,
  null,
  'Trigger impide eliminar movimientos de stock (libro mayor inmutable)'
);

select * from finish();
rollback;
