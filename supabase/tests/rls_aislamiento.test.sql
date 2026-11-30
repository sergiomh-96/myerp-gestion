begin;
select plan(4);

-- Crear dos usuarios y dos organizaciones distintas
do $$
declare
  v_u1 uuid := 'aaaa0001-0000-4000-8000-000000000001';
  v_u2 uuid := 'aaaa0002-0000-4000-8000-000000000002';
  v_org1 text;
  v_org2 text;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values
    (v_u1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'u1@test.local', 'x', now(), now(), now()),
    (v_u2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'u2@test.local', 'x', now(), now(), now());

  v_org1 := public.fn_crear_organizacion('Org A', null, v_u1);
  v_org2 := public.fn_crear_organizacion('Org B', null, v_u2);

  insert into public.emisores (organizacion_id, nif, nombre_fiscal, creado_por)
  values
    (v_org1, 'A00000001', 'Emisor Org A', v_u1),
    (v_org2, 'B00000002', 'Emisor Org B', v_u2);
end;
$$;

-- Simular sesión del usuario 1 (Org A)
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaa0001-0000-4000-8000-000000000001', true);

select is(
  (select count(*)::int from public.organizaciones where nombre = 'Org A'),
  1,
  'Usuario de Org A ve su propia organización'
);

select is(
  (select count(*)::int from public.organizaciones where nombre = 'Org B'),
  0,
  'Usuario de Org A NO ve Org B'
);

select is(
  (select count(*)::int from public.emisores where nif = 'B00000002'),
  0,
  'Usuario de Org A NO ve emisores de Org B'
);

select is(
  (select count(*)::int from public.impuestos i join public.organizaciones o on o.id = i.organizacion_id where o.nombre = 'Org B'),
  0,
  'Usuario de Org A NO ve impuestos de Org B'
);

select * from finish();
rollback;
