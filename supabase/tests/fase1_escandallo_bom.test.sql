begin;
select plan(5);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

-- Escandallo de 3 niveles:
-- Nivel 1: Termostato Domótico (ensamblado) -> 1x PCB Ensamblada (subensamblado) + 1x Carcasa (componente, coste 4.00)
-- Nivel 2: PCB Ensamblada -> 2x Relé 16A (componente, coste 2.50, merma 10%) + 1x MCU ESP32 (componente, coste 3.00)
-- Coste teórico materiales por unidad:
--   Relé: 2 * 1.10 = 2.20 uds * 2.50 = 5.5000
--   MCU:  1 * 1.00 = 1.00 ud  * 3.00 = 3.0000
--   Carcasa: 1 * 1.00 = 1.00 ud * 4.00 = 4.0000
--   Total materiales = 12.5000
--   Operación montaje 30 min a 20 EUR/h = 10.0000
--   Coste unitario total = 22.5000

do $$
declare
  v_org       uuid;
  v_term      uuid;
  v_pcb       uuid;
  v_carcasa   uuid;
  v_rele      uuid;
  v_mcu       uuid;
  v_esc_pcb   uuid;
  v_esc_term  uuid;
begin
  select id into v_org from public.organizaciones limit 1;

  insert into public.articulos (organizacion_id, referencia, nombre, tipo, precio_venta) values
    (v_org, 'BOM-TERM', 'Termostato WiFi', 'ensamblado', 89.00) returning id into v_term;
  insert into public.articulos (organizacion_id, referencia, nombre, tipo, precio_venta) values
    (v_org, 'BOM-PCB',  'PCB Principal',   'ensamblado', 0) returning id into v_pcb;
  insert into public.articulos (organizacion_id, referencia, nombre, tipo, precio_venta) values
    (v_org, 'BOM-CARC', 'Carcasa ABS',     'componente', 0) returning id into v_carcasa;
  insert into public.articulos (organizacion_id, referencia, nombre, tipo, precio_venta) values
    (v_org, 'BOM-RELE', 'Relé 16A',        'componente', 0) returning id into v_rele;
  insert into public.articulos (organizacion_id, referencia, nombre, tipo, precio_venta) values
    (v_org, 'BOM-MCU',  'ESP32-S3',        'componente', 0) returning id into v_mcu;

  insert into public.articulos_costes (organizacion_id, articulo_id, coste_compra) values
    (v_org, v_carcasa, 4.00),
    (v_org, v_rele,    2.50),
    (v_org, v_mcu,     3.00);

  -- Escandallo PCB (vigente)
  insert into public.escandallos (organizacion_id, articulo_id, version, estado, cantidad_base)
  values (v_org, v_pcb, 1, 'vigente', 1) returning id into v_esc_pcb;

  insert into public.escandallo_lineas (organizacion_id, escandallo_id, componente_articulo_id, cantidad, merma_pct) values
    (v_org, v_esc_pcb, v_rele, 2, 10),
    (v_org, v_esc_pcb, v_mcu,  1, 0);

  -- Escandallo Termostato (vigente)
  insert into public.escandallos (organizacion_id, articulo_id, version, estado, cantidad_base)
  values (v_org, v_term, 1, 'vigente', 1) returning id into v_esc_term;

  insert into public.escandallo_lineas (organizacion_id, escandallo_id, componente_articulo_id, cantidad, merma_pct) values
    (v_org, v_esc_term, v_pcb,     1, 0),
    (v_org, v_esc_term, v_carcasa, 1, 0);

  insert into public.escandallo_operaciones (organizacion_id, escandallo_id, nombre, tiempo_minutos, coste_hora)
  values (v_org, v_esc_term, 'Montaje y test', 30, 20.00);
end;
$$;

-- 1. Explosión multinivel devuelve 4 nodos (PCB + Carcasa en nivel 1, Relé + MCU en nivel 2)
select is(
  (select count(*)::int from public.fn_explotar_escandallo(
    (select e.id from public.escandallos e join public.articulos a on a.id = e.articulo_id where a.referencia = 'BOM-TERM' limit 1),
    10
  )),
  4,
  'Explosión multinivel devuelve los 4 nodos del árbol'
);

-- 2. Cantidad con merma del Relé para 10 termostatos = 10 * 2 * 1.10 = 22.0000
select is(
  (select cantidad_con_merma from public.fn_explotar_escandallo(
    (select e.id from public.escandallos e join public.articulos a on a.id = e.articulo_id where a.referencia = 'BOM-TERM' limit 1),
    10
  ) where referencia = 'BOM-RELE'),
  22.0000::numeric(14,4),
  'Merma del 10% aplicada correctamente en nivel 2 (22 uds para 10 dispositivos)'
);

-- 3. Cálculo de coste unitario = 12.50 materiales + 10.00 operaciones = 22.5000
select is(
  (select coste_unitario from public.fn_calcular_coste_escandallo(
    (select e.id from public.escandallos e join public.articulos a on a.id = e.articulo_id where a.referencia = 'BOM-TERM' limit 1)
  )),
  22.5000::numeric(14,4),
  'Coste unitario calculado con materiales, mermas y operaciones = 22.5000'
);

-- 4. "Dónde se usa" encuentra que PCB se usa en BOM-TERM
select is(
  (select count(*)::int from public.fn_donde_se_usa(
    (select id from public.articulos where referencia = 'BOM-PCB')
  ) where referencia_padre = 'BOM-TERM'),
  1,
  'fn_donde_se_usa localiza BOM-TERM como padre de BOM-PCB'
);

-- 5. Detección de ciclos: intentar añadir BOM-TERM dentro de BOM-PCB debe fallar
select throws_ok(
  $$
    insert into public.escandallo_lineas (organizacion_id, escandallo_id, componente_articulo_id, cantidad)
    values (
      (select id from public.organizaciones limit 1),
      (select e.id from public.escandallos e join public.articulos a on a.id = e.articulo_id where a.referencia = 'BOM-PCB' limit 1),
      (select id from public.articulos where referencia = 'BOM-TERM'),
      1
    )
  $$,
  null,
  null,
  'Trigger impide ciclos en el árbol de escandallos'
);

select * from finish();
rollback;
