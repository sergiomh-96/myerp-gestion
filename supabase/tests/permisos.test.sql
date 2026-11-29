begin;
select plan(3);

-- Comercial intenta insertar un emisor -> debe fallar por RLS
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

select throws_ok(
  $$
    insert into public.emisores (organizacion_id, nif, nombre_fiscal)
    values ((select id from public.organizaciones limit 1), 'X9999999X', 'Intruso SL')
  $$,
  '42501',
  null,
  'Comercial NO puede insertar emisores'
);

-- Admin sí puede insertar emisores
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

select lives_ok(
  $$
    insert into public.emisores (organizacion_id, nif, nombre_fiscal)
    values ((select id from public.organizaciones limit 1), 'B99999991', 'Emisor Nuevo SL')
  $$,
  'Admin SÍ puede insertar emisores'
);

select is(
  (select count(*)::int from public.auditoria where tabla = 'emisores' and accion = 'INSERT' and datos_despues ->> 'nif' = 'B99999991'),
  1,
  'La inserción de emisor genera registro en auditoría'
);

select * from finish();
rollback;
