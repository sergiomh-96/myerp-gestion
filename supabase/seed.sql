-- =============================================================================
-- Semilla de desarrollo local (MyERP)
-- Usuarios de prueba:
--   Admin:     admin@demo.local      / Password123!
--   Comercial: comercial@demo.local  / Password123! (solo Emisor 1)
-- =============================================================================

do $$
declare
  v_admin_id     uuid := '11111111-1111-4111-8111-111111111111';
  v_com_id       uuid := '22222222-2222-4222-8222-222222222222';
  v_org_id       uuid;
  v_rol_com_id   uuid;
  v_miembro_com  uuid;
  v_emisor_1_id  uuid;
  v_emisor_2_id  uuid;
  v_irpf_15_id   uuid;
begin
  -- 1. Crear usuarios en auth.users + auth.identities
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values
  (
    v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'admin@demo.local', extensions.crypt('Password123!', extensions.gen_salt('bf')),
    now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nombre_completo":"Sergio Admin"}'::jsonb,
    now(), now(), '', '', '', ''
  ),
  (
    v_com_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'comercial@demo.local', extensions.crypt('Password123!', extensions.gen_salt('bf')),
    now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nombre_completo":"Laura Comercial"}'::jsonb,
    now(), now(), '', '', '', ''
  )
  on conflict (id) do nothing;

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values
  (
    gen_random_uuid(), v_admin_id, v_admin_id::text,
    jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@demo.local'),
    'email', now(), now(), now()
  ),
  (
    gen_random_uuid(), v_com_id, v_com_id::text,
    jsonb_build_object('sub', v_com_id::text, 'email', 'comercial@demo.local'),
    'email', now(), now(), now()
  )
  on conflict do nothing;

  -- 2. Crear organización Domótica Demo con fn_crear_organizacion
  v_org_id := public.fn_crear_organizacion('Domótica Demo', 'B12345674', v_admin_id);

  select id into v_irpf_15_id
  from public.impuestos
  where organizacion_id = v_org_id and codigo = 'IRPF_15'
  limit 1;

  -- 3. Crear 2 emisores (Autónomo + Sociedad)
  insert into public.emisores (
    organizacion_id, nif, nombre_fiscal, nombre_comercial, regimen,
    direccion, codigo_postal, ciudad, provincia, pais, email, iban,
    irpf_defecto_id, pie_legal, creado_por
  ) values (
    v_org_id, '12345678Z', 'Sergio García López', 'Domótica Sergio', 'autonomo',
    'Calle Mayor 12', '28001', 'Madrid', 'Madrid', 'ES',
    'facturacion@domoticademo.es', 'ES9121000418450200051332',
    v_irpf_15_id, 'Inscrito en el RETA. IVA incluido según normativa vigente.', v_admin_id
  ) returning id into v_emisor_1_id;

  insert into public.emisores (
    organizacion_id, nif, nombre_fiscal, nombre_comercial, regimen,
    direccion, codigo_postal, ciudad, provincia, pais, email, iban,
    pie_legal, creado_por
  ) values (
    v_org_id, 'B12345674', 'Domótica Inteligente SL', 'Domótica SL', 'sociedad',
    'Av. Innovación 45', '28050', 'Madrid', 'Madrid', 'ES',
    'admin@domoticasl.es', 'ES7921000813610123456789',
    'Registro Mercantil de Madrid, Tomo 1234, Folio 56.', v_admin_id
  ) returning id into v_emisor_2_id;

  -- 4. Series 2026 por emisor
  insert into public.series_numeracion (organizacion_id, emisor_id, tipo_documento, codigo, nombre, prefijo, ejercicio, por_defecto, creado_por) values
    (v_org_id, v_emisor_1_id, 'presupuesto',  'P', 'Presupuestos 2026',      'P26-', 2026, true, v_admin_id),
    (v_org_id, v_emisor_1_id, 'factura',      'F', 'Facturas 2026',          'F26-', 2026, true, v_admin_id),
    (v_org_id, v_emisor_1_id, 'rectificativa','R', 'Rectificativas 2026',    'R26-', 2026, true, v_admin_id),
    (v_org_id, v_emisor_2_id, 'presupuesto',  'P', 'Presupuestos SL 2026',   'PSL26-', 2026, true, v_admin_id),
    (v_org_id, v_emisor_2_id, 'factura',      'F', 'Facturas SL 2026',       'FSL26-', 2026, true, v_admin_id);

  -- 5. Asignar Comercial limitado SOLO al Emisor 1
  select id into v_rol_com_id
  from public.roles
  where organizacion_id = v_org_id and codigo = 'comercial'
  limit 1;

  insert into public.miembros (organizacion_id, usuario_id, rol_id, acceso_todos_emisores, estado, creado_por)
  values (v_org_id, v_com_id, v_rol_com_id, false, 'activo', v_admin_id)
  returning id into v_miembro_com;

  insert into public.miembros_emisores (miembro_id, emisor_id)
  values (v_miembro_com, v_emisor_1_id);
end;
$$;
