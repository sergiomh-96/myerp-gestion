-- =============================================================================
-- 08: Auditoría inmutable, actividad, notas, adjuntos y fn_crear_organizacion
-- =============================================================================

create table public.auditoria (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid references public.organizaciones(id) on delete cascade,
  tabla           text not null,
  registro_id     uuid,
  accion          text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  datos_antes     jsonb,
  datos_despues   jsonb,
  usuario_id      uuid references auth.users(id) default auth.uid(),
  creado_en       timestamptz not null default now()
);

create index idx_auditoria_organizacion on public.auditoria (organizacion_id, creado_en desc);
create index idx_auditoria_registro on public.auditoria (tabla, registro_id);

alter table public.auditoria enable row level security;

create policy auditoria_select on public.auditoria
  for select to authenticated
  using (organizacion_id is not null and public.fn_tiene_permiso(organizacion_id, 'configuracion', 'ver'));

create policy auditoria_insert on public.auditoria
  for insert to authenticated
  with check (false); -- Solo vía trigger security definer

create policy auditoria_update on public.auditoria
  for update to authenticated
  using (false);

create policy auditoria_delete on public.auditoria
  for delete to authenticated
  using (false);

create or replace function privado.trg_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
  v_reg_id uuid;
  v_antes  jsonb;
  v_desp   jsonb;
begin
  if tg_op = 'INSERT' then
    v_desp := to_jsonb(new);
    v_org_id := nullif(v_desp ->> 'organizacion_id', '')::uuid;
    v_reg_id := nullif(v_desp ->> 'id', '')::uuid;
  elsif tg_op = 'UPDATE' then
    v_antes := to_jsonb(old);
    v_desp := to_jsonb(new);
    v_org_id := coalesce(nullif(v_desp ->> 'organizacion_id', '')::uuid, nullif(v_antes ->> 'organizacion_id', '')::uuid);
    v_reg_id := nullif(v_desp ->> 'id', '')::uuid;
  elsif tg_op = 'DELETE' then
    v_antes := to_jsonb(old);
    v_org_id := nullif(v_antes ->> 'organizacion_id', '')::uuid;
    v_reg_id := nullif(v_antes ->> 'id', '')::uuid;
  end if;

  insert into public.auditoria (organizacion_id, tabla, registro_id, accion, datos_antes, datos_despues, usuario_id)
  values (v_org_id, tg_table_name, v_reg_id, tg_op, v_antes, v_desp, auth.uid());

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- Asociar auditoría a tablas críticas del núcleo
create trigger trg_emisores_auditoria
  after insert or update or delete on public.emisores
  for each row execute function privado.trg_auditoria();

create trigger trg_series_auditoria
  after insert or update or delete on public.series_numeracion
  for each row execute function privado.trg_auditoria();

create trigger trg_impuestos_auditoria
  after insert or update or delete on public.impuestos
  for each row execute function privado.trg_auditoria();

create trigger trg_miembros_auditoria
  after insert or update or delete on public.miembros
  for each row execute function privado.trg_auditoria();

-- Actividad, notas y adjuntos polimórficos por entidad
create table public.actividad (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  entidad_tipo    text not null,
  entidad_id      uuid not null,
  tipo_evento     text not null,
  descripcion     text not null,
  metadata        jsonb not null default '{}'::jsonb,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid()
);

create index idx_actividad_entidad on public.actividad (organizacion_id, entidad_tipo, entidad_id, creado_en desc);

alter table public.actividad enable row level security;

create policy actividad_select on public.actividad
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id));

create policy actividad_insert on public.actividad
  for insert to authenticated
  with check (public.fn_es_miembro(organizacion_id));

create policy actividad_update on public.actividad
  for update to authenticated
  using (false);

create policy actividad_delete on public.actividad
  for delete to authenticated
  using (false);

create table public.notas (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  entidad_tipo    text not null,
  entidad_id      uuid not null,
  contenido       text not null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_notas_entidad on public.notas (organizacion_id, entidad_tipo, entidad_id);

create trigger trg_notas_actualizado
  before update on public.notas
  for each row execute function public.fn_set_actualizado_en();

alter table public.notas enable row level security;

create policy notas_select on public.notas
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id));

create policy notas_insert on public.notas
  for insert to authenticated
  with check (public.fn_es_miembro(organizacion_id));

create policy notas_update on public.notas
  for update to authenticated
  using (public.fn_es_miembro(organizacion_id) and creado_por = (select auth.uid()))
  with check (public.fn_es_miembro(organizacion_id));

create policy notas_delete on public.notas
  for delete to authenticated
  using (public.fn_es_miembro(organizacion_id) and (creado_por = (select auth.uid()) or public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar')));

create table public.adjuntos (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  entidad_tipo    text not null,
  entidad_id      uuid not null,
  nombre_archivo  text not null,
  storage_path    text not null,
  mime_type       text,
  tamano_bytes    bigint,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_adjuntos_entidad on public.adjuntos (organizacion_id, entidad_tipo, entidad_id);

alter table public.adjuntos enable row level security;

create policy adjuntos_select on public.adjuntos
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id));

create policy adjuntos_insert on public.adjuntos
  for insert to authenticated
  with check (public.fn_es_miembro(organizacion_id));

create policy adjuntos_update on public.adjuntos
  for update to authenticated
  using (public.fn_es_miembro(organizacion_id))
  with check (public.fn_es_miembro(organizacion_id));

create policy adjuntos_delete on public.adjuntos
  for delete to authenticated
  using (public.fn_es_miembro(organizacion_id));

-- =============================================================================
-- RPC atómica: fn_crear_organizacion
-- Crea la organización, los 4 roles del sistema con su matriz de permisos,
-- el miembro Admin, los impuestos españoles estándar y formas/plazos de pago.
-- =============================================================================
create or replace function public.fn_crear_organizacion(
  p_nombre text,
  p_nif    text default null,
  p_owner  uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id   uuid;
  v_org_id    uuid;
  v_rol_admin uuid;
  v_rol_com   uuid;
  v_rol_adm   uuid;
  v_rol_prod  uuid;
  v_re_52     uuid;
  v_re_14     uuid;
  v_re_05     uuid;
  v_re_0      uuid;
begin
  v_user_id := coalesce(p_owner, auth.uid());
  if v_user_id is null then
    raise exception 'Se requiere un usuario autenticado para crear una organización';
  end if;

  if trim(coalesce(p_nombre, '')) = '' then
    raise exception 'El nombre de la organización es obligatorio';
  end if;

  insert into public.organizaciones (nombre, nif, creado_por)
  values (trim(p_nombre), nullif(trim(coalesce(p_nif, '')), ''), v_user_id)
  returning id into v_org_id;

  -- 1. Crear 4 roles del sistema
  insert into public.roles (organizacion_id, nombre, codigo, descripcion, es_sistema, creado_por)
  values (v_org_id, 'Administrador', 'admin', 'Acceso total al sistema y configuración', true, v_user_id)
  returning id into v_rol_admin;

  insert into public.roles (organizacion_id, nombre, codigo, descripcion, es_sistema, creado_por)
  values (v_org_id, 'Comercial', 'comercial', 'Clientes, presupuestos, pedidos y consulta de catálogo y stock', true, v_user_id)
  returning id into v_rol_com;

  insert into public.roles (organizacion_id, nombre, codigo, descripcion, es_sistema, creado_por)
  values (v_org_id, 'Administrativo', 'administrativo', 'Facturación, cobros, pagos, compras, gastos, tesorería e informes', true, v_user_id)
  returning id into v_rol_adm;

  insert into public.roles (organizacion_id, nombre, codigo, descripcion, es_sistema, creado_por)
  values (v_org_id, 'Producción', 'produccion', 'Escandallos (lectura), órdenes de fabricación, stock y trazabilidad', true, v_user_id)
  returning id into v_rol_prod;

  -- Admin: todos los permisos
  insert into public.roles_permisos (rol_id, permiso_id)
  select v_rol_admin, p.id from public.permisos p;

  -- Comercial: clientes, presupuestos/pedidos (ventas), ver catálogo y stock (sin costes ni finanzas ni facturación)
  insert into public.roles_permisos (rol_id, permiso_id)
  select v_rol_com, p.id
  from public.permisos p
  where (p.modulo = 'clientes' and p.accion in ('ver', 'crear', 'editar'))
     or (p.modulo = 'catalogo' and p.accion in ('ver'))
     or (p.modulo = 'ventas'   and p.accion in ('ver', 'crear', 'editar', 'aprobar', 'ver_importes'))
     or (p.modulo = 'stock'    and p.accion in ('ver'));

  -- Administrativo: clientes, catálogo (con costes), ventas, facturación, compras, finanzas, informes
  insert into public.roles_permisos (rol_id, permiso_id)
  select v_rol_adm, p.id
  from public.permisos p
  where p.modulo in ('clientes', 'ventas', 'facturacion', 'compras', 'finanzas', 'informes')
     or (p.modulo = 'catalogo' and p.accion in ('ver', 'ver_costes'))
     or (p.modulo = 'stock'    and p.accion in ('ver'));

  -- Producción: catálogo (ver), stock (ver/crear/editar/aprobar), producción (ver/crear/editar/aprobar), compras (ver)
  insert into public.roles_permisos (rol_id, permiso_id)
  select v_rol_prod, p.id
  from public.permisos p
  where (p.modulo = 'catalogo'   and p.accion in ('ver'))
     or (p.modulo = 'stock'      and p.accion in ('ver', 'crear', 'editar', 'aprobar'))
     or (p.modulo = 'produccion' and p.accion in ('ver', 'crear', 'editar', 'aprobar'))
     or (p.modulo = 'compras'    and p.accion in ('ver'));

  -- 2. Miembro fundador como Admin con acceso a todos los emisores
  insert into public.miembros (organizacion_id, usuario_id, rol_id, acceso_todos_emisores, estado, creado_por)
  values (v_org_id, v_user_id, v_rol_admin, true, 'activo', v_user_id);

  -- 3. Impuestos estándar de España (Recargos primero para enlazarlos a IVA)
  insert into public.impuestos (organizacion_id, tipo, codigo, nombre, porcentaje, clave_fiscal, creado_por)
  values (v_org_id, 'recargo', 'RE_52', 'Recargo equivalencia 5,2%', 5.2000, 'RE52', v_user_id)
  returning id into v_re_52;

  insert into public.impuestos (organizacion_id, tipo, codigo, nombre, porcentaje, clave_fiscal, creado_por)
  values (v_org_id, 'recargo', 'RE_14', 'Recargo equivalencia 1,4%', 1.4000, 'RE14', v_user_id)
  returning id into v_re_14;

  insert into public.impuestos (organizacion_id, tipo, codigo, nombre, porcentaje, clave_fiscal, creado_por)
  values (v_org_id, 'recargo', 'RE_05', 'Recargo equivalencia 0,5%', 0.5000, 'RE05', v_user_id)
  returning id into v_re_05;

  insert into public.impuestos (organizacion_id, tipo, codigo, nombre, porcentaje, clave_fiscal, creado_por)
  values (v_org_id, 'recargo', 'RE_0', 'Recargo equivalencia 0%', 0.0000, 'RE0', v_user_id)
  returning id into v_re_0;

  insert into public.impuestos (organizacion_id, tipo, codigo, nombre, porcentaje, clave_fiscal, recargo_asociado_id, por_defecto, creado_por) values
    (v_org_id, 'iva', 'IVA_21', 'IVA General 21%',        21.0000, 'S1', v_re_52, true,  v_user_id),
    (v_org_id, 'iva', 'IVA_10', 'IVA Reducido 10%',       10.0000, 'S1', v_re_14, false, v_user_id),
    (v_org_id, 'iva', 'IVA_4',  'IVA Superreducido 4%',    4.0000, 'S1', v_re_05, false, v_user_id),
    (v_org_id, 'iva', 'IVA_0',  'IVA Exento / 0%',         0.0000, 'E1', v_re_0,  false, v_user_id),
    (v_org_id, 'irpf', 'IRPF_15', 'Retención IRPF 15%',   15.0000, 'IRPF15', null, true,  v_user_id),
    (v_org_id, 'irpf', 'IRPF_7',  'Retención IRPF 7%',     7.0000, 'IRPF7',  null, false, v_user_id),
    (v_org_id, 'irpf', 'IRPF_19', 'Retención IRPF 19%',   19.0000, 'IRPF19', null, false, v_user_id);

  -- 4. Formas y plazos de pago por defecto
  insert into public.formas_pago (organizacion_id, nombre, tipo, por_defecto, creado_por) values
    (v_org_id, 'Transferencia bancaria', 'transferencia', true,  v_user_id),
    (v_org_id, 'Tarjeta',                'tarjeta',       false, v_user_id),
    (v_org_id, 'Domiciliación SEPA',     'domiciliacion', false, v_user_id),
    (v_org_id, 'Efectivo',               'efectivo',      false, v_user_id);

  insert into public.plazos_pago (organizacion_id, nombre, vencimientos, por_defecto, creado_por) values
    (v_org_id, 'Al contado',   '[{"dias": 0, "porcentaje": 100}]'::jsonb,                           true,  v_user_id),
    (v_org_id, 'A 30 días',    '[{"dias": 30, "porcentaje": 100}]'::jsonb,                          false, v_user_id),
    (v_org_id, '30 y 60 días', '[{"dias": 30, "porcentaje": 50}, {"dias": 60, "porcentaje": 50}]'::jsonb, false, v_user_id);

  return v_org_id;
end;
$$;
