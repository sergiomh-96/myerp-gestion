begin;
select plan(4);

-- Verificar con los datos sembrados en seed.sql:
-- Comercial (22222222-...) solo tiene acceso al emisor 1 (12345678Z), no al emisor 2 (B12345674)
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

select is(
  (select count(*)::int from public.emisores where nif = '12345678Z'),
  1,
  'Comercial ve el emisor 1 asignado'
);

select is(
  (select count(*)::int from public.emisores where nif = 'B12345674'),
  0,
  'Comercial NO ve el emisor 2 no asignado'
);

select is(
  (select count(*)::int from public.series_numeracion where prefijo = 'F26-'),
  1,
  'Comercial ve las series del emisor 1'
);

select is(
  (select count(*)::int from public.series_numeracion where prefijo = 'FSL26-'),
  0,
  'Comercial NO ve las series del emisor 2'
);

select * from finish();
rollback;
