begin;
select plan(3);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

select is(
  (select codigo_formateado from public.fn_reservar_numero((select id from public.series_numeracion where prefijo = 'F26-' limit 1))),
  'F26-0001',
  'Primera reserva devuelve F26-0001'
);

select is(
  (select codigo_formateado from public.fn_reservar_numero((select id from public.series_numeracion where prefijo = 'F26-' limit 1))),
  'F26-0002',
  'Segunda reserva devuelve F26-0002 sin huecos'
);

-- Comercial sin acceso al emisor 2 no puede reservar número de la serie del emisor 2
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

select throws_ok(
  $$
    select * from public.fn_reservar_numero(
      (select id from public.series_numeracion where prefijo = 'FSL26-' limit 1)
    )
  $$,
  null,
  null,
  'Comercial no puede reservar número en serie de emisor no autorizado'
);

select * from finish();
rollback;
