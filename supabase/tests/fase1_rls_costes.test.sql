begin;
select plan(4);

-- Como Admin creamos un artículo con coste de compra
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  v_org uuid;
  v_art uuid;
begin
  select id into v_org from public.organizaciones limit 1;
  insert into public.articulos (organizacion_id, referencia, nombre, tipo, precio_venta)
  values (v_org, 'TEST-RLS-01', 'Sensor Temperatura', 'compraventa', 49.90)
  returning id into v_art;

  insert into public.articulos_costes (organizacion_id, articulo_id, coste_compra)
  values (v_org, v_art, 12.50);
end;
$$;

select is(
  (select count(*)::int from public.articulos where referencia = 'TEST-RLS-01'),
  1,
  'Admin ve el artículo'
);

select is(
  (select count(*)::int from public.articulos_costes ac join public.articulos a on a.id = ac.articulo_id where a.referencia = 'TEST-RLS-01'),
  1,
  'Admin ve el coste en articulos_costes'
);

-- Cambiamos al usuario Comercial: ve el artículo pero NO los costes
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

select is(
  (select count(*)::int from public.articulos where referencia = 'TEST-RLS-01'),
  1,
  'Comercial ve el artículo en catálogo'
);

select is(
  (select count(*)::int from public.articulos_costes),
  0,
  'Comercial NO puede leer articulos_costes por RLS'
);

select * from finish();
rollback;
