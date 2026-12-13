-- =============================================================================
-- SCRIPT DE RESETEO COMPLETO MyERP (IDs alfanuméricos de 6 caracteres)
-- ATENCIÓN: Borra todas las tablas de public y las vuelve a crear desde cero.
-- Ejecutar en el SQL Editor de Supabase Cloud.
-- =============================================================================

drop schema if exists public cascade;
drop schema if exists privado cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to postgres, anon, authenticated, service_role;

-- Limpiar políticas de storage previas si existen
drop policy if exists storage_org_select on storage.objects;
drop policy if exists storage_org_insert on storage.objects;
drop policy if exists storage_org_update on storage.objects;
drop policy if exists storage_org_delete on storage.objects;


-- >>> 20261129000000_00_extensiones_y_utilidades.sql
-- =============================================================================
-- 00: Extensiones, esquema privado y utilidades comunes
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;

-- Trigger genérico para actualizar actualizado_en
create or replace function public.fn_set_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

-- Trigger genérico para rellenar creado_por si viene nulo
create or replace function public.fn_set_creado_por()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.creado_por is null then
    new.creado_por = auth.uid();
  end if;
  return new;
end;
$$;

-- Generador de identificadores alfanuméricos cortos de 6 caracteres (sin 0/O/1/I)
create or replace function public.fn_gen_id6()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(6);
  v_out   text := '';
  i       integer;
begin
  for i in 0..5 loop
    v_out := v_out || substr(v_chars, (get_byte(v_bytes, i) % length(v_chars)) + 1, 1);
  end loop;
  return v_out;
end;
$$;


-- >>> 20261129000001_01_organizaciones_miembros.sql
-- =============================================================================
-- 01: Organizaciones, perfiles de usuario y membresías
-- =============================================================================

create type public.estado_miembro as enum ('invitado', 'activo', 'desactivado');

create table public.organizaciones (
  id              text primary key default public.fn_gen_id6(),
  nombre          text not null,
  nif             text,
  modulos_activos jsonb not null default '{
    "clientes": true,
    "catalogo": true,
    "ventas": true,
    "facturacion": true,
    "finanzas": true,
    "stock": false,
    "produccion": false,
    "compras": false,
    "informes": true
  }'::jsonb,
  ajustes         jsonb not null default '{"divisa": "EUR", "idioma": "es"}'::jsonb,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create trigger trg_organizaciones_actualizado
  before update on public.organizaciones
  for each row execute function public.fn_set_actualizado_en();

create table public.perfiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text not null,
  nombre_completo text,
  avatar_url      text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

create trigger trg_perfiles_actualizado
  before update on public.perfiles
  for each row execute function public.fn_set_actualizado_en();

-- Sincronización automática de perfil al crear usuario en auth.users
create or replace function privado.fn_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, email, nombre_completo)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'nombre_completo', new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        nombre_completo = case
          when excluded.nombre_completo <> '' then excluded.nombre_completo
          else public.perfiles.nombre_completo
        end;
  return new;
end;
$$;

drop trigger if exists trg_auth_users_perfil on auth.users;
create trigger trg_auth_users_perfil
  after insert on auth.users
  for each row execute function privado.fn_handle_new_user();

-- Tabla roles se crea en migración 02; aquí creamos miembros y añadimos FK a rol_id en 02
create table public.miembros (
  id                    text primary key default public.fn_gen_id6(),
  organizacion_id       text not null references public.organizaciones(id) on delete cascade,
  usuario_id            uuid not null references auth.users(id) on delete cascade,
  rol_id                text,
  acceso_todos_emisores boolean not null default false,
  estado                public.estado_miembro not null default 'activo',
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  creado_por            uuid references auth.users(id) default auth.uid(),
  eliminado_en          timestamptz,
  unique (organizacion_id, usuario_id)
);

create index idx_miembros_organizacion on public.miembros (organizacion_id);
create index idx_miembros_usuario on public.miembros (usuario_id);

create trigger trg_miembros_actualizado
  before update on public.miembros
  for each row execute function public.fn_set_actualizado_en();


-- >>> 20261129000002_02_roles_permisos.sql
-- =============================================================================
-- 02: Catálogo global de permisos, roles por organización y asignación
-- =============================================================================

create table public.permisos (
  id          text primary key default public.fn_gen_id6(),
  modulo      text not null,
  accion      text not null,
  descripcion text not null,
  unique (modulo, accion)
);

create table public.roles (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  nombre          text not null,
  codigo          text not null,
  descripcion     text,
  es_sistema      boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_roles_organizacion on public.roles (organizacion_id);

create trigger trg_roles_actualizado
  before update on public.roles
  for each row execute function public.fn_set_actualizado_en();

create table public.roles_permisos (
  rol_id     text not null references public.roles(id) on delete cascade,
  permiso_id text not null references public.permisos(id) on delete cascade,
  primary key (rol_id, permiso_id)
);

create index idx_roles_permisos_permiso on public.roles_permisos (permiso_id);

-- FK diferida desde miembros a roles
alter table public.miembros
  alter column rol_id set not null,
  add constraint fk_miembros_rol foreign key (rol_id) references public.roles(id);

create index idx_miembros_rol on public.miembros (rol_id);

-- Semilla del catálogo global de permisos (módulo × acción + permisos especiales)
insert into public.permisos (modulo, accion, descripcion) values
  -- Clientes
  ('clientes', 'ver', 'Ver clientes'),
  ('clientes', 'crear', 'Crear clientes'),
  ('clientes', 'editar', 'Editar clientes'),
  ('clientes', 'aprobar', 'Aprobar cambios en clientes'),
  ('clientes', 'borrar', 'Archivar clientes'),
  ('clientes', 'ver_todos', 'Ver clientes de todos los comerciales'),
  -- Catálogo
  ('catalogo', 'ver', 'Ver catálogo y artículos'),
  ('catalogo', 'crear', 'Crear artículos y escandallos'),
  ('catalogo', 'editar', 'Editar artículos y escandallos'),
  ('catalogo', 'aprobar', 'Aprobar versiones de escandallo'),
  ('catalogo', 'borrar', 'Archivar artículos'),
  ('catalogo', 'ver_costes', 'Ver costes de compra y márgenes'),
  -- Ventas
  ('ventas', 'ver', 'Ver presupuestos, pedidos y albaranes'),
  ('ventas', 'crear', 'Crear presupuestos y pedidos'),
  ('ventas', 'editar', 'Editar documentos de venta en borrador'),
  ('ventas', 'aprobar', 'Aprobar y convertir documentos de venta'),
  ('ventas', 'borrar', 'Eliminar borradores de venta'),
  ('ventas', 'ver_importes', 'Ver precios de venta e importes'),
  -- Facturación
  ('facturacion', 'ver', 'Ver facturas'),
  ('facturacion', 'crear', 'Crear borradores de factura'),
  ('facturacion', 'editar', 'Editar borradores de factura'),
  ('facturacion', 'emitir', 'Emitir facturas y rectificativas'),
  ('facturacion', 'borrar', 'Eliminar borradores de factura'),
  -- Compras
  ('compras', 'ver', 'Ver proveedores y compras'),
  ('compras', 'crear', 'Crear solicitudes y pedidos de compra'),
  ('compras', 'editar', 'Editar compras'),
  ('compras', 'aprobar', 'Aprobar pedidos de compra'),
  ('compras', 'borrar', 'Archivar compras'),
  -- Stock
  ('stock', 'ver', 'Consultar stock y almacenes'),
  ('stock', 'crear', 'Registrar movimientos e inventarios'),
  ('stock', 'editar', 'Gestionar almacenes y ubicaciones'),
  ('stock', 'aprobar', 'Aprobar ajustes de inventario'),
  ('stock', 'borrar', 'Archivar almacenes'),
  -- Producción
  ('produccion', 'ver', 'Ver órdenes de fabricación'),
  ('produccion', 'crear', 'Crear órdenes de fabricación'),
  ('produccion', 'editar', 'Editar órdenes de fabricación'),
  ('produccion', 'aprobar', 'Confirmar y terminar órdenes de fabricación'),
  ('produccion', 'borrar', 'Cancelar órdenes de fabricación'),
  -- Finanzas
  ('finanzas', 'ver', 'Ver cobros, pagos, gastos y tesorería'),
  ('finanzas', 'crear', 'Registrar cobros, pagos y gastos'),
  ('finanzas', 'editar', 'Editar tesorería y conciliación'),
  ('finanzas', 'aprobar', 'Aprobar liquidaciones y pagos'),
  ('finanzas', 'borrar', 'Archivar registros financieros'),
  -- Informes
  ('informes', 'ver', 'Ver informes y exportar datos'),
  -- Configuración
  ('configuracion', 'ver', 'Ver configuración de la organización'),
  ('configuracion', 'crear', 'Crear emisores, series, impuestos y usuarios'),
  ('configuracion', 'editar', 'Editar configuración de la organización'),
  ('configuracion', 'aprobar', 'Aprobar cambios críticos de configuración'),
  ('configuracion', 'borrar', 'Archivar elementos de configuración')
on conflict (modulo, accion) do nothing;


-- >>> 20261129000003_03_helpers_rls.sql
-- =============================================================================
-- 03: Helpers de seguridad RLS y políticas del núcleo
-- =============================================================================

create or replace function public.fn_es_miembro(p_org text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.miembros m
    where m.usuario_id = (select auth.uid())
      and m.organizacion_id = p_org
      and m.estado = 'activo'
      and m.eliminado_en is null
  );
$$;

create or replace function public.fn_tiene_permiso(p_org text, p_modulo text, p_accion text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.miembros m
    join public.roles_permisos rp on rp.rol_id = m.rol_id
    join public.permisos p        on p.id = rp.permiso_id
    where m.usuario_id = (select auth.uid())
      and m.organizacion_id = p_org
      and m.estado = 'activo'
      and m.eliminado_en is null
      and p.modulo = p_modulo
      and p.accion = p_accion
  );
$$;

-- RLS para organizaciones
alter table public.organizaciones enable row level security;

create policy organizaciones_select on public.organizaciones
  for select to authenticated
  using (public.fn_es_miembro(id));

create policy organizaciones_insert on public.organizaciones
  for insert to authenticated
  with check (false); -- Solo vía fn_crear_organizacion

create policy organizaciones_update on public.organizaciones
  for update to authenticated
  using (public.fn_tiene_permiso(id, 'configuracion', 'editar'))
  with check (public.fn_tiene_permiso(id, 'configuracion', 'editar'));

create policy organizaciones_delete on public.organizaciones
  for delete to authenticated
  using (public.fn_tiene_permiso(id, 'configuracion', 'borrar'));

-- RLS para perfiles (puede ver su propio perfil o los de miembros de su misma organización)
alter table public.perfiles enable row level security;

create policy perfiles_select on public.perfiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.miembros m1
      join public.miembros m2 on m2.organizacion_id = m1.organizacion_id
      where m1.usuario_id = (select auth.uid())
        and m1.estado = 'activo'
        and m1.eliminado_en is null
        and m2.usuario_id = public.perfiles.id
    )
  );

create policy perfiles_insert on public.perfiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy perfiles_update on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy perfiles_delete on public.perfiles
  for delete to authenticated
  using (false);

-- RLS para miembros
alter table public.miembros enable row level security;

create policy miembros_select on public.miembros
  for select to authenticated
  using (
    usuario_id = (select auth.uid())
    or public.fn_es_miembro(organizacion_id)
  );

create policy miembros_insert on public.miembros
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));

create policy miembros_update on public.miembros
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));

create policy miembros_delete on public.miembros
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar'));

-- RLS para permisos (catálogo global solo lectura)
alter table public.permisos enable row level security;

create policy permisos_select on public.permisos
  for select to authenticated
  using (true);

create policy permisos_insert on public.permisos
  for insert to authenticated
  with check (false);

create policy permisos_update on public.permisos
  for update to authenticated
  using (false);

create policy permisos_delete on public.permisos
  for delete to authenticated
  using (false);

-- RLS para roles
alter table public.roles enable row level security;

create policy roles_select on public.roles
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id));

create policy roles_insert on public.roles
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));

create policy roles_update on public.roles
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));

create policy roles_delete on public.roles
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar') and not es_sistema);

-- RLS para roles_permisos
alter table public.roles_permisos enable row level security;

create policy roles_permisos_select on public.roles_permisos
  for select to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = roles_permisos.rol_id
        and public.fn_es_miembro(r.organizacion_id)
    )
  );

create policy roles_permisos_insert on public.roles_permisos
  for insert to authenticated
  with check (
    exists (
      select 1 from public.roles r
      where r.id = roles_permisos.rol_id
        and public.fn_tiene_permiso(r.organizacion_id, 'configuracion', 'crear')
    )
  );

create policy roles_permisos_update on public.roles_permisos
  for update to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = roles_permisos.rol_id
        and public.fn_tiene_permiso(r.organizacion_id, 'configuracion', 'editar')
    )
  );

create policy roles_permisos_delete on public.roles_permisos
  for delete to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = roles_permisos.rol_id
        and public.fn_tiene_permiso(r.organizacion_id, 'configuracion', 'borrar')
    )
  );


-- >>> 20261129000004_04_emisores.sql
-- =============================================================================
-- 04: Emisores (entidades fiscales) y acceso de miembros a emisores
-- =============================================================================

create type public.regimen_emisor as enum ('autonomo', 'sociedad');

create table public.emisores (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  nif               text not null,
  nombre_fiscal     text not null,
  nombre_comercial  text,
  regimen           public.regimen_emisor not null default 'autonomo',
  direccion         text,
  codigo_postal     text,
  ciudad            text,
  provincia         text,
  pais              text not null default 'ES',
  email             text,
  telefono          text,
  iban              text,
  logo_path         text,
  pie_legal         text,
  plantilla_doc     text not null default 'clasica',
  irpf_defecto_id   text, -- FK a impuestos añadida en migración 06
  activo            boolean not null default true,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz,
  unique (organizacion_id, nif)
);

create index idx_emisores_organizacion on public.emisores (organizacion_id);

create trigger trg_emisores_actualizado
  before update on public.emisores
  for each row execute function public.fn_set_actualizado_en();

create table public.miembros_emisores (
  miembro_id text not null references public.miembros(id) on delete cascade,
  emisor_id  text not null references public.emisores(id) on delete cascade,
  primary key (miembro_id, emisor_id)
);

create index idx_miembros_emisores_emisor on public.miembros_emisores (emisor_id);

-- Helper RLS para comprobar acceso de un usuario a un emisor concreto
create or replace function public.fn_puede_emisor(p_emisor text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.emisores e
    join public.miembros m
      on m.organizacion_id = e.organizacion_id
     and m.usuario_id = (select auth.uid())
     and m.estado = 'activo'
     and m.eliminado_en is null
    where e.id = p_emisor
      and (
        m.acceso_todos_emisores = true
        or exists (
          select 1
          from public.miembros_emisores me
          where me.miembro_id = m.id
            and me.emisor_id = e.id
        )
      )
  );
$$;

-- RLS para emisores
alter table public.emisores enable row level security;

create policy emisores_select on public.emisores
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id) and public.fn_puede_emisor(id));

create policy emisores_insert on public.emisores
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));

create policy emisores_update on public.emisores
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));

create policy emisores_delete on public.emisores
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar'));

-- RLS para miembros_emisores
alter table public.miembros_emisores enable row level security;

create policy miembros_emisores_select on public.miembros_emisores
  for select to authenticated
  using (
    exists (
      select 1 from public.miembros m
      where m.id = miembros_emisores.miembro_id
        and (m.usuario_id = (select auth.uid()) or public.fn_es_miembro(m.organizacion_id))
    )
  );

create policy miembros_emisores_insert on public.miembros_emisores
  for insert to authenticated
  with check (
    exists (
      select 1 from public.miembros m
      where m.id = miembros_emisores.miembro_id
        and public.fn_tiene_permiso(m.organizacion_id, 'configuracion', 'crear')
    )
  );

create policy miembros_emisores_update on public.miembros_emisores
  for update to authenticated
  using (
    exists (
      select 1 from public.miembros m
      where m.id = miembros_emisores.miembro_id
        and public.fn_tiene_permiso(m.organizacion_id, 'configuracion', 'editar')
    )
  );

create policy miembros_emisores_delete on public.miembros_emisores
  for delete to authenticated
  using (
    exists (
      select 1 from public.miembros m
      where m.id = miembros_emisores.miembro_id
        and public.fn_tiene_permiso(m.organizacion_id, 'configuracion', 'borrar')
    )
  );


-- >>> 20261129000005_05_series_numeracion.sql
-- =============================================================================
-- 05: Series de numeración y reserva correlativa sin huecos
-- =============================================================================

create type public.tipo_documento_serie as enum (
  'presupuesto',
  'pedido',
  'albaran',
  'factura',
  'rectificativa',
  'simplificada',
  'pedido_compra',
  'orden_fabricacion'
);

create table public.series_numeracion (
  id               text primary key default public.fn_gen_id6(),
  organizacion_id  text not null references public.organizaciones(id) on delete cascade,
  emisor_id        text not null references public.emisores(id) on delete cascade,
  tipo_documento   public.tipo_documento_serie not null,
  codigo           text not null,
  nombre           text not null,
  prefijo          text not null,
  ejercicio        integer not null check (ejercicio between 2000 and 2100),
  siguiente_numero integer not null default 1 check (siguiente_numero >= 1),
  digitos          integer not null default 4 check (digitos between 1 and 10),
  por_defecto      boolean not null default false,
  activa           boolean not null default true,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  creado_por       uuid references auth.users(id) default auth.uid(),
  eliminado_en     timestamptz,
  unique (emisor_id, codigo, ejercicio)
);

create index idx_series_organizacion on public.series_numeracion (organizacion_id);
create index idx_series_emisor on public.series_numeracion (emisor_id);

-- Solo una serie por defecto activa por emisor, tipo y ejercicio
create unique index idx_series_una_por_defecto
  on public.series_numeracion (emisor_id, tipo_documento, ejercicio)
  where por_defecto = true and eliminado_en is null;

create trigger trg_series_actualizado
  before update on public.series_numeracion
  for each row execute function public.fn_set_actualizado_en();

-- RLS
alter table public.series_numeracion enable row level security;

create policy series_select on public.series_numeracion
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id) and public.fn_puede_emisor(emisor_id));

create policy series_insert on public.series_numeracion
  for insert to authenticated
  with check (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear')
    and public.fn_puede_emisor(emisor_id)
  );

create policy series_update on public.series_numeracion
  for update to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar')
    and public.fn_puede_emisor(emisor_id)
  )
  with check (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar')
    and public.fn_puede_emisor(emisor_id)
  );

create policy series_delete on public.series_numeracion
  for delete to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar')
    and public.fn_puede_emisor(emisor_id)
  );

-- Reserva atómica de número correlativo con bloqueo de fila (FOR UPDATE)
create or replace function public.fn_reservar_numero(p_serie_id text)
returns table (numero integer, codigo_formateado text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_serie public.series_numeracion%rowtype;
  v_num   integer;
begin
  select * into v_serie
  from public.series_numeracion
  where id = p_serie_id
    and eliminado_en is null
  for update;

  if not found then
    raise exception 'Serie de numeración no encontrada: %', p_serie_id;
  end if;

  if not v_serie.activa then
    raise exception 'La serie % está inactiva', v_serie.codigo;
  end if;

  -- Si se llama desde un usuario autenticado, validar pertenencia y emisor
  if auth.uid() is not null then
    if not (public.fn_es_miembro(v_serie.organizacion_id) and public.fn_puede_emisor(v_serie.emisor_id)) then
      raise exception 'Sin permiso sobre la serie %', p_serie_id;
    end if;
  end if;

  v_num := v_serie.siguiente_numero;

  update public.series_numeracion
  set siguiente_numero = v_num + 1,
      actualizado_en = now()
  where id = p_serie_id;

  numero := v_num;
  codigo_formateado := v_serie.prefijo || lpad(v_num::text, v_serie.digitos, '0');
  return next;
end;
$$;


-- >>> 20261129000006_06_impuestos.sql
-- =============================================================================
-- 06: Impuestos (IVA, recargo de equivalencia, IRPF) con vigencia
-- =============================================================================

create type public.tipo_impuesto as enum ('iva', 'recargo', 'irpf');

create table public.impuestos (
  id                  text primary key default public.fn_gen_id6(),
  organizacion_id     text not null references public.organizaciones(id) on delete cascade,
  tipo                public.tipo_impuesto not null,
  codigo              text not null,
  nombre              text not null,
  porcentaje          numeric(7,4) not null check (porcentaje >= 0 and porcentaje <= 100),
  clave_fiscal        text,
  recargo_asociado_id text references public.impuestos(id),
  vigente_desde       date not null default current_date,
  vigente_hasta       date,
  por_defecto         boolean not null default false,
  activo              boolean not null default true,
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now(),
  creado_por          uuid references auth.users(id) default auth.uid(),
  eliminado_en        timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_impuestos_organizacion on public.impuestos (organizacion_id);
create index idx_impuestos_tipo on public.impuestos (organizacion_id, tipo);

create trigger trg_impuestos_actualizado
  before update on public.impuestos
  for each row execute function public.fn_set_actualizado_en();

-- FK diferida desde emisores.irpf_defecto_id
alter table public.emisores
  add constraint fk_emisores_irpf_defecto
  foreign key (irpf_defecto_id) references public.impuestos(id);

-- RLS
alter table public.impuestos enable row level security;

create policy impuestos_select on public.impuestos
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id));

create policy impuestos_insert on public.impuestos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));

create policy impuestos_update on public.impuestos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));

create policy impuestos_delete on public.impuestos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar'));


-- >>> 20261129000007_07_formas_pago.sql
-- =============================================================================
-- 07: Formas de pago y plazos de pago
-- =============================================================================

create type public.tipo_forma_pago as enum (
  'transferencia',
  'tarjeta',
  'domiciliacion',
  'efectivo',
  'pasarela',
  'otro'
);

create table public.formas_pago (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  nombre          text not null,
  tipo            public.tipo_forma_pago not null default 'transferencia',
  por_defecto     boolean not null default false,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, nombre)
);

create index idx_formas_pago_organizacion on public.formas_pago (organizacion_id);

create trigger trg_formas_pago_actualizado
  before update on public.formas_pago
  for each row execute function public.fn_set_actualizado_en();

alter table public.formas_pago enable row level security;

create policy formas_pago_select on public.formas_pago
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id));

create policy formas_pago_insert on public.formas_pago
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));

create policy formas_pago_update on public.formas_pago
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));

create policy formas_pago_delete on public.formas_pago
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar'));

create table public.plazos_pago (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  nombre          text not null,
  -- Array JSON de objetos { "dias": 30, "porcentaje": 50 } cuya suma de porcentajes = 100
  vencimientos    jsonb not null default '[{"dias": 0, "porcentaje": 100}]'::jsonb,
  por_defecto     boolean not null default false,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, nombre)
);

create index idx_plazos_pago_organizacion on public.plazos_pago (organizacion_id);

create trigger trg_plazos_pago_actualizado
  before update on public.plazos_pago
  for each row execute function public.fn_set_actualizado_en();

alter table public.plazos_pago enable row level security;

create policy plazos_pago_select on public.plazos_pago
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id));

create policy plazos_pago_insert on public.plazos_pago
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));

create policy plazos_pago_update on public.plazos_pago
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));

create policy plazos_pago_delete on public.plazos_pago
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar'));


-- >>> 20261129000008_08_auditoria_actividad.sql
-- =============================================================================
-- 08: Auditoría inmutable, actividad, notas, adjuntos y fn_crear_organizacion
-- =============================================================================

create table public.auditoria (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text references public.organizaciones(id) on delete cascade,
  tabla           text not null,
  registro_id     text,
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
  v_org_id text;
  v_reg_id text;
  v_antes  jsonb;
  v_desp   jsonb;
begin
  if tg_op = 'INSERT' then
    v_desp := to_jsonb(new);
    v_org_id := nullif(v_desp ->> 'organizacion_id', '');
    v_reg_id := nullif(v_desp ->> 'id', '');
  elsif tg_op = 'UPDATE' then
    v_antes := to_jsonb(old);
    v_desp := to_jsonb(new);
    v_org_id := coalesce(nullif(v_desp ->> 'organizacion_id', ''), nullif(v_antes ->> 'organizacion_id', ''));
    v_reg_id := nullif(v_desp ->> 'id', '');
  elsif tg_op = 'DELETE' then
    v_antes := to_jsonb(old);
    v_org_id := nullif(v_antes ->> 'organizacion_id', '');
    v_reg_id := nullif(v_antes ->> 'id', '');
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
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  entidad_tipo    text not null,
  entidad_id      text not null,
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
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  entidad_tipo    text not null,
  entidad_id      text not null,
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
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  entidad_tipo    text not null,
  entidad_id      text not null,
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
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id   uuid;
  v_org_id    text;
  v_rol_admin text;
  v_rol_com   text;
  v_rol_adm   text;
  v_rol_prod  text;
  v_re_52     text;
  v_re_14     text;
  v_re_05     text;
  v_re_0      text;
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


-- >>> 20261129000009_09_storage.sql
-- =============================================================================
-- 09: Buckets privados de Supabase Storage con aislamiento por organizacion_id
-- =============================================================================

insert into storage.buckets (id, name, public)
values
  ('logos', 'logos', false),
  ('adjuntos', 'adjuntos', false),
  ('documentos', 'documentos', false)
on conflict (id) do nothing;

-- Estructura de path obligatoria: <organizacion_id>/...
create policy storage_org_select on storage.objects
  for select to authenticated
  using (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

create policy storage_org_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

create policy storage_org_update on storage.objects
  for update to authenticated
  using (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

create policy storage_org_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('logos', 'adjuntos', 'documentos')
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_tiene_permiso(((storage.foldername(name))[1]), 'configuracion', 'borrar')
  );


-- >>> 20261129000010_10_clientes.sql
-- =============================================================================
-- 10: Clientes, contactos, direcciones y condiciones fiscales
-- =============================================================================

create type public.tipo_cliente as enum ('empresa', 'particular');
create type public.estado_cliente as enum ('potencial', 'activo', 'inactivo');
create type public.tipo_direccion as enum ('facturacion', 'entrega', 'ambas');
create type public.regimen_fiscal_cliente as enum (
  'iva_general',
  'recargo_equivalencia',
  'exento',
  'intracomunitario',
  'exportacion'
);

create table public.clientes (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  codigo          text,
  nombre          text not null,
  nombre_comercial text,
  nif             text,
  tipo            public.tipo_cliente not null default 'empresa',
  email           text,
  telefono        text,
  web             text,
  origen          text,
  estado          public.estado_cliente not null default 'activo',
  comercial_id    uuid references auth.users(id),
  notas           text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_clientes_organizacion on public.clientes (organizacion_id);
create index idx_clientes_nif on public.clientes (organizacion_id, nif);
create index idx_clientes_estado on public.clientes (organizacion_id, estado);
create index idx_clientes_comercial on public.clientes (comercial_id);

create trigger trg_clientes_actualizado
  before update on public.clientes
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_clientes_auditoria
  after insert or update or delete on public.clientes
  for each row execute function privado.trg_auditoria();

-- RLS: si el usuario tiene clientes.ver_todos ve todos; si no, solo los asignados o creados por él
alter table public.clientes enable row level security;

create policy clientes_select on public.clientes
  for select to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'clientes', 'ver')
    and (
      public.fn_tiene_permiso(organizacion_id, 'clientes', 'ver_todos')
      or comercial_id = (select auth.uid())
      or comercial_id is null
      or creado_por = (select auth.uid())
    )
  );

create policy clientes_insert on public.clientes
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'crear'));

create policy clientes_update on public.clientes
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'));

create policy clientes_delete on public.clientes
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'borrar'));

-- Contactos de cliente
create table public.clientes_contactos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  cliente_id      text not null references public.clientes(id) on delete cascade,
  nombre          text not null,
  cargo           text,
  email           text,
  telefono        text,
  es_principal    boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_clientes_contactos_org on public.clientes_contactos (organizacion_id);
create index idx_clientes_contactos_cliente on public.clientes_contactos (cliente_id);

create trigger trg_clientes_contactos_actualizado
  before update on public.clientes_contactos
  for each row execute function public.fn_set_actualizado_en();

alter table public.clientes_contactos enable row level security;

create policy clientes_contactos_select on public.clientes_contactos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'ver'));

create policy clientes_contactos_insert on public.clientes_contactos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'crear'));

create policy clientes_contactos_update on public.clientes_contactos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'));

create policy clientes_contactos_delete on public.clientes_contactos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'borrar'));

-- Direcciones de cliente (facturación y entrega, preparado para extranjero)
create table public.clientes_direcciones (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  cliente_id      text not null references public.clientes(id) on delete cascade,
  tipo            public.tipo_direccion not null default 'ambas',
  etiqueta        text,
  direccion       text not null,
  codigo_postal   text,
  ciudad          text,
  provincia       text,
  pais            text not null default 'ES',
  es_principal    boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_clientes_direcciones_org on public.clientes_direcciones (organizacion_id);
create index idx_clientes_direcciones_cliente on public.clientes_direcciones (cliente_id);

create trigger trg_clientes_direcciones_actualizado
  before update on public.clientes_direcciones
  for each row execute function public.fn_set_actualizado_en();

alter table public.clientes_direcciones enable row level security;

create policy clientes_direcciones_select on public.clientes_direcciones
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'ver'));

create policy clientes_direcciones_insert on public.clientes_direcciones
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'crear'));

create policy clientes_direcciones_update on public.clientes_direcciones
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'));

create policy clientes_direcciones_delete on public.clientes_direcciones
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'borrar'));

-- Condiciones comerciales y fiscales del cliente (1:1 con cliente)
create table public.clientes_condiciones (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  cliente_id      text not null unique references public.clientes(id) on delete cascade,
  forma_pago_id   text references public.formas_pago(id),
  plazo_pago_id   text references public.plazos_pago(id),
  tarifa_id       text, -- FK a tarifas añadida en migración 11
  descuento_pct   numeric(7,4) not null default 0 check (descuento_pct >= 0 and descuento_pct <= 100),
  regimen_fiscal  public.regimen_fiscal_cliente not null default 'iva_general',
  aplica_irpf     boolean not null default false,
  irpf_id         text references public.impuestos(id),
  iban            text,
  mandato_sepa    text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_clientes_condiciones_org on public.clientes_condiciones (organizacion_id);

create trigger trg_clientes_condiciones_actualizado
  before update on public.clientes_condiciones
  for each row execute function public.fn_set_actualizado_en();

alter table public.clientes_condiciones enable row level security;

create policy clientes_condiciones_select on public.clientes_condiciones
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'ver'));

create policy clientes_condiciones_insert on public.clientes_condiciones
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'crear'));

create policy clientes_condiciones_update on public.clientes_condiciones
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'));

create policy clientes_condiciones_delete on public.clientes_condiciones
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'borrar'));


-- >>> 20261129000011_11_proveedores_y_categorias.sql
-- =============================================================================
-- 11: Proveedores (base Fase 1), categorías en árbol y tarifas
-- =============================================================================

create table public.proveedores (
  id                   text primary key default public.fn_gen_id6(),
  organizacion_id      text not null references public.organizaciones(id) on delete cascade,
  nombre               text not null,
  nif                  text,
  email                text,
  telefono             text,
  divisa               text not null default 'EUR',
  plazo_entrega_dias   integer,
  activo               boolean not null default true,
  notas                text,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  creado_por           uuid references auth.users(id) default auth.uid(),
  eliminado_en         timestamptz
);

create index idx_proveedores_org on public.proveedores (organizacion_id);

create trigger trg_proveedores_actualizado
  before update on public.proveedores
  for each row execute function public.fn_set_actualizado_en();

alter table public.proveedores enable row level security;

create policy proveedores_select on public.proveedores
  for select to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'ver')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver')
  );

create policy proveedores_insert on public.proveedores
  for insert to authenticated
  with check (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'crear')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear')
  );

create policy proveedores_update on public.proveedores
  for update to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'editar')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
  )
  with check (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'editar')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
  );

create policy proveedores_delete on public.proveedores
  for delete to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'compras', 'borrar')
    or public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar')
  );

-- Categorías en árbol
create table public.categorias (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  padre_id        text references public.categorias(id) on delete set null,
  nombre          text not null,
  slug            text not null,
  orden           integer not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, slug)
);

create index idx_categorias_org on public.categorias (organizacion_id);
create index idx_categorias_padre on public.categorias (padre_id);

create trigger trg_categorias_actualizado
  before update on public.categorias
  for each row execute function public.fn_set_actualizado_en();

alter table public.categorias enable row level security;

create policy categorias_select on public.categorias
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy categorias_insert on public.categorias
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy categorias_update on public.categorias
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy categorias_delete on public.categorias
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Tarifas de venta
create table public.tarifas (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  nombre          text not null,
  descripcion     text,
  es_general      boolean not null default false,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, nombre)
);

create index idx_tarifas_org on public.tarifas (organizacion_id);

create trigger trg_tarifas_actualizado
  before update on public.tarifas
  for each row execute function public.fn_set_actualizado_en();

alter table public.tarifas enable row level security;

create policy tarifas_select on public.tarifas
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy tarifas_insert on public.tarifas
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy tarifas_update on public.tarifas
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy tarifas_delete on public.tarifas
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Enlazar clientes_condiciones.tarifa_id -> tarifas.id
alter table public.clientes_condiciones
  add constraint fk_clientes_condiciones_tarifa
  foreign key (tarifa_id) references public.tarifas(id);


-- >>> 20261129000012_12_catalogo_articulos.sql
-- =============================================================================
-- 12: Catálogo de artículos, variantes, costes segregados (RLS), tarifas y proveedores
-- =============================================================================

create type public.tipo_articulo as enum (
  'compraventa',
  'ensamblado',
  'componente',
  'servicio'
);

create type public.tipo_traza as enum ('ninguna', 'lote', 'serie');

create table public.articulos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  referencia      text not null,
  nombre          text not null,
  descripcion     text,
  tipo            public.tipo_articulo not null default 'compraventa',
  categoria_id    text references public.categorias(id) on delete set null,
  unidad          text not null default 'ud',
  precio_venta    numeric(14,4) not null default 0 check (precio_venta >= 0),
  iva_id          text references public.impuestos(id),
  controla_stock  boolean not null default true,
  traza           public.tipo_traza not null default 'ninguna',
  stock_minimo    numeric(14,4) not null default 0,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, referencia)
);

create index idx_articulos_org on public.articulos (organizacion_id);
create index idx_articulos_categoria on public.articulos (categoria_id);
create index idx_articulos_tipo on public.articulos (organizacion_id, tipo);

create trigger trg_articulos_actualizado
  before update on public.articulos
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_articulos_auditoria
  after insert or update or delete on public.articulos
  for each row execute function privado.trg_auditoria();

alter table public.articulos enable row level security;

create policy articulos_select on public.articulos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy articulos_insert on public.articulos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy articulos_update on public.articulos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy articulos_delete on public.articulos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Variantes de artículo (color, voltaje, firmware...)
create table public.articulos_variantes (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  articulo_id     text not null references public.articulos(id) on delete cascade,
  sku             text not null,
  nombre          text not null,
  codigo_barras   text,
  atributos       jsonb not null default '{}'::jsonb,
  precio_venta    numeric(14,4) check (precio_venta is null or precio_venta >= 0),
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, sku)
);

create index idx_variantes_org on public.articulos_variantes (organizacion_id);
create index idx_variantes_articulo on public.articulos_variantes (articulo_id);

create trigger trg_variantes_actualizado
  before update on public.articulos_variantes
  for each row execute function public.fn_set_actualizado_en();

alter table public.articulos_variantes enable row level security;

create policy variantes_select on public.articulos_variantes
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy variantes_insert on public.articulos_variantes
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy variantes_update on public.articulos_variantes
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy variantes_delete on public.articulos_variantes
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- =============================================================================
-- TABLA SEGREGADA POR RLS: articulos_costes
-- Solo accesible con permiso catalogo.ver_costes (oculta costes al Comercial).
-- =============================================================================
create table public.articulos_costes (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  articulo_id       text not null references public.articulos(id) on delete cascade,
  variante_id       text references public.articulos_variantes(id) on delete cascade,
  coste_compra      numeric(14,4) not null default 0 check (coste_compra >= 0),
  coste_escandallo  numeric(14,4),
  coste_medio       numeric(14,4),
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz
);

create unique index idx_articulos_costes_unico
  on public.articulos_costes (articulo_id, coalesce(variante_id, ''))
  where eliminado_en is null;
create index idx_articulos_costes_org on public.articulos_costes (organizacion_id);

create trigger trg_articulos_costes_actualizado
  before update on public.articulos_costes
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_articulos_costes_auditoria
  after insert or update or delete on public.articulos_costes
  for each row execute function privado.trg_auditoria();

alter table public.articulos_costes enable row level security;

create policy articulos_costes_select on public.articulos_costes
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_costes_insert on public.articulos_costes
  for insert to authenticated
  with check (
    public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear')
    and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes')
  );

create policy articulos_costes_update on public.articulos_costes
  for update to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
    and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes')
  )
  with check (
    public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar')
    and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes')
  );

create policy articulos_costes_delete on public.articulos_costes
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Líneas de tarifa (precios por tarifa / volumen)
create table public.tarifas_lineas (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  tarifa_id       text not null references public.tarifas(id) on delete cascade,
  articulo_id     text not null references public.articulos(id) on delete cascade,
  variante_id     text references public.articulos_variantes(id) on delete cascade,
  cantidad_minima numeric(14,4) not null default 1 check (cantidad_minima > 0),
  precio          numeric(14,4) not null check (precio >= 0),
  descuento_pct   numeric(7,4) not null default 0 check (descuento_pct >= 0 and descuento_pct <= 100),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_tarifas_lineas_org on public.tarifas_lineas (organizacion_id);
create index idx_tarifas_lineas_tarifa on public.tarifas_lineas (tarifa_id, articulo_id);

create trigger trg_tarifas_lineas_actualizado
  before update on public.tarifas_lineas
  for each row execute function public.fn_set_actualizado_en();

alter table public.tarifas_lineas enable row level security;

create policy tarifas_lineas_select on public.tarifas_lineas
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy tarifas_lineas_insert on public.tarifas_lineas
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy tarifas_lineas_update on public.tarifas_lineas
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy tarifas_lineas_delete on public.tarifas_lineas
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Proveedores habituales por artículo (también protegido por ver_costes para no filtrar costes de compra)
create table public.articulos_proveedores (
  id                   text primary key default public.fn_gen_id6(),
  organizacion_id      text not null references public.organizaciones(id) on delete cascade,
  articulo_id          text not null references public.articulos(id) on delete cascade,
  variante_id          text references public.articulos_variantes(id) on delete cascade,
  proveedor_id         text not null references public.proveedores(id) on delete cascade,
  referencia_proveedor text,
  coste                numeric(14,4) not null default 0 check (coste >= 0),
  plazo_entrega_dias   integer,
  cantidad_minima      numeric(14,4) not null default 1,
  es_habitual          boolean not null default false,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  creado_por           uuid references auth.users(id) default auth.uid(),
  eliminado_en         timestamptz
);

create index idx_articulos_prov_org on public.articulos_proveedores (organizacion_id);
create index idx_articulos_prov_articulo on public.articulos_proveedores (articulo_id);

create trigger trg_articulos_prov_actualizado
  before update on public.articulos_proveedores
  for each row execute function public.fn_set_actualizado_en();

alter table public.articulos_proveedores enable row level security;

create policy articulos_prov_select on public.articulos_proveedores
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_prov_insert on public.articulos_proveedores
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear') and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_prov_update on public.articulos_proveedores
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar') and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar') and public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy articulos_prov_delete on public.articulos_proveedores
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));


-- >>> 20261129000013_13_escandallos_bom.sql
-- =============================================================================
-- 13: Escandallos (BOM multinivel), líneas, operaciones e histórico de costes
-- =============================================================================

create type public.estado_escandallo as enum ('borrador', 'vigente', 'obsoleto');

create table public.escandallos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  articulo_id     text not null references public.articulos(id) on delete cascade,
  variante_id     text references public.articulos_variantes(id) on delete cascade,
  version         integer not null default 1 check (version >= 1),
  estado          public.estado_escandallo not null default 'borrador',
  cantidad_base   numeric(14,4) not null default 1 check (cantidad_base > 0),
  coste_indirecto numeric(14,4) not null default 0 check (coste_indirecto >= 0),
  notas           text,
  vigente_desde   date,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_escandallos_org on public.escandallos (organizacion_id);
create index idx_escandallos_articulo on public.escandallos (articulo_id);

-- Solo un escandallo vigente por artículo y variante
create unique index idx_escandallo_unico_vigente
  on public.escandallos (articulo_id, coalesce(variante_id, ''))
  where estado = 'vigente' and eliminado_en is null;

create unique index idx_escandallo_version_unica
  on public.escandallos (articulo_id, coalesce(variante_id, ''), version)
  where eliminado_en is null;

create trigger trg_escandallos_actualizado
  before update on public.escandallos
  for each row execute function public.fn_set_actualizado_en();

alter table public.escandallos enable row level security;

create policy escandallos_select on public.escandallos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy escandallos_insert on public.escandallos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy escandallos_update on public.escandallos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy escandallos_delete on public.escandallos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Líneas de escandallo (componentes)
create table public.escandallo_lineas (
  id                     text primary key default public.fn_gen_id6(),
  organizacion_id        text not null references public.organizaciones(id) on delete cascade,
  escandallo_id          text not null references public.escandallos(id) on delete cascade,
  componente_articulo_id text not null references public.articulos(id),
  componente_variante_id text references public.articulos_variantes(id),
  cantidad               numeric(14,4) not null check (cantidad > 0),
  unidad                 text not null default 'ud',
  merma_pct              numeric(7,4) not null default 0 check (merma_pct >= 0 and merma_pct < 100),
  opcional               boolean not null default false,
  aplica_variantes       text[] not null default '{}',
  orden                  integer not null default 0,
  creado_en              timestamptz not null default now(),
  actualizado_en         timestamptz not null default now(),
  creado_por             uuid references auth.users(id) default auth.uid(),
  eliminado_en           timestamptz
);

create index idx_escandallo_lineas_org on public.escandallo_lineas (organizacion_id);
create index idx_escandallo_lineas_escandallo on public.escandallo_lineas (escandallo_id);
create index idx_escandallo_lineas_componente on public.escandallo_lineas (componente_articulo_id);

create trigger trg_escandallo_lineas_actualizado
  before update on public.escandallo_lineas
  for each row execute function public.fn_set_actualizado_en();

alter table public.escandallo_lineas enable row level security;

create policy escandallo_lineas_select on public.escandallo_lineas
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy escandallo_lineas_insert on public.escandallo_lineas
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy escandallo_lineas_update on public.escandallo_lineas
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy escandallo_lineas_delete on public.escandallo_lineas
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Operaciones opcionales (montaje, firmware, test, embalaje)
create table public.escandallo_operaciones (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  escandallo_id   text not null references public.escandallos(id) on delete cascade,
  nombre          text not null,
  tiempo_minutos  numeric(10,2) not null default 0 check (tiempo_minutos >= 0),
  coste_hora      numeric(14,4) not null default 0 check (coste_hora >= 0),
  orden           integer not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_escandallo_ops_org on public.escandallo_operaciones (organizacion_id);
create index idx_escandallo_ops_escandallo on public.escandallo_operaciones (escandallo_id);

create trigger trg_escandallo_ops_actualizado
  before update on public.escandallo_operaciones
  for each row execute function public.fn_set_actualizado_en();

alter table public.escandallo_operaciones enable row level security;

create policy escandallo_ops_select on public.escandallo_operaciones
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver'));

create policy escandallo_ops_insert on public.escandallo_operaciones
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'crear'));

create policy escandallo_ops_update on public.escandallo_operaciones
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'editar'));

create policy escandallo_ops_delete on public.escandallo_operaciones
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'borrar'));

-- Histórico de costes calculados (protegido por catalogo.ver_costes)
create table public.escandallo_costes_historico (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  escandallo_id     text not null references public.escandallos(id) on delete cascade,
  coste_materiales  numeric(14,4) not null,
  coste_operaciones numeric(14,4) not null default 0,
  coste_indirecto   numeric(14,4) not null default 0,
  coste_unitario    numeric(14,4) not null,
  creado_en         timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid()
);

create index idx_escandallo_hist_org on public.escandallo_costes_historico (organizacion_id);
create index idx_escandallo_hist_esc on public.escandallo_costes_historico (escandallo_id, creado_en desc);

alter table public.escandallo_costes_historico enable row level security;

create policy escandallo_hist_select on public.escandallo_costes_historico
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy escandallo_hist_insert on public.escandallo_costes_historico
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'catalogo', 'ver_costes'));

create policy escandallo_hist_update on public.escandallo_costes_historico
  for update to authenticated
  using (false);

create policy escandallo_hist_delete on public.escandallo_costes_historico
  for delete to authenticated
  using (false);


-- >>> 20261129000014_14_escandallos_funciones.sql
-- =============================================================================
-- 14: Funciones SQL de escandallos (detección de ciclos, explosión multinivel,
--     dónde se usa, coste calculado y versionado)
-- =============================================================================

-- 1. Trigger de detección de ciclos al insertar o actualizar escandallo_lineas
create or replace function privado.trg_escandallo_sin_ciclos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_articulo_padre text;
  v_hay_ciclo      boolean;
begin
  select articulo_id into v_articulo_padre
  from public.escandallos
  where id = new.escandallo_id;

  if v_articulo_padre = new.componente_articulo_id then
    raise exception 'Ciclo detectado: un artículo no puede contenerse a sí mismo en su escandallo';
  end if;

  with recursive arbol(articulo_id, profundidad) as (
    select new.componente_articulo_id, 1
    union all
    select el.componente_articulo_id, a.profundidad + 1
    from arbol a
    join public.escandallos e
      on e.articulo_id = a.articulo_id
     and e.eliminado_en is null
     and e.estado in ('vigente', 'borrador')
    join public.escandallo_lineas el
      on el.escandallo_id = e.id
     and el.eliminado_en is null
    where a.profundidad < 20
  )
  select exists (
    select 1 from arbol where articulo_id = v_articulo_padre
  ) into v_hay_ciclo;

  if v_hay_ciclo then
    raise exception 'Ciclo detectado en el árbol de escandallos para el artículo %', v_articulo_padre;
  end if;

  return new;
end;
$$;

create trigger trg_escandallo_lineas_sin_ciclos
  before insert or update of componente_articulo_id, escandallo_id
  on public.escandallo_lineas
  for each row execute function privado.trg_escandallo_sin_ciclos();

-- 2. Explosión multinivel de materiales con mermas acumuladas
create or replace function public.fn_explotar_escandallo(
  p_escandallo_id text,
  p_cantidad      numeric default 1,
  p_variante_id   text default null
)
returns table (
  nivel                  integer,
  componente_articulo_id text,
  componente_variante_id text,
  referencia             text,
  nombre                 text,
  tipo                   public.tipo_articulo,
  unidad                 text,
  cantidad_neta          numeric(14,4),
  cantidad_con_merma     numeric(14,4),
  es_hoja                boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive explosion as (
    -- Nivel 1: líneas directas del escandallo raíz
    select
      1 as nivel,
      el.componente_articulo_id,
      el.componente_variante_id,
      el.unidad,
      round((el.cantidad / e.cantidad_base) * p_cantidad, 4)::numeric(14,4) as cantidad_neta,
      round(((el.cantidad / e.cantidad_base) * p_cantidad) * (1 + (el.merma_pct / 100.0)), 4)::numeric(14,4) as cantidad_con_merma,
      array[e.articulo_id, el.componente_articulo_id] as camino
    from public.escandallos e
    join public.escandallo_lineas el
      on el.escandallo_id = e.id
     and el.eliminado_en is null
    where e.id = p_escandallo_id
      and e.eliminado_en is null
      and (auth.uid() is null or public.fn_tiene_permiso(e.organizacion_id, 'catalogo', 'ver'))
      and (
        cardinality(el.aplica_variantes) = 0
        or p_variante_id is null
        or p_variante_id = any(el.aplica_variantes)
      )

    union all

    -- Niveles siguientes: si el componente tiene un escandallo vigente, se explota
    select
      ex.nivel + 1 as nivel,
      el2.componente_articulo_id,
      el2.componente_variante_id,
      el2.unidad,
      round((el2.cantidad / e2.cantidad_base) * ex.cantidad_con_merma, 4)::numeric(14,4) as cantidad_neta,
      round(((el2.cantidad / e2.cantidad_base) * ex.cantidad_con_merma) * (1 + (el2.merma_pct / 100.0)), 4)::numeric(14,4) as cantidad_con_merma,
      ex.camino || el2.componente_articulo_id as camino
    from explosion ex
    join public.escandallos e2
      on e2.articulo_id = ex.componente_articulo_id
     and (e2.variante_id is not distinct from ex.componente_variante_id or e2.variante_id is null)
     and e2.estado = 'vigente'
     and e2.eliminado_en is null
    join public.escandallo_lineas el2
      on el2.escandallo_id = e2.id
     and el2.eliminado_en is null
    where ex.nivel < 15
      and not (el2.componente_articulo_id = any(ex.camino))
  )
  select
    ex.nivel,
    ex.componente_articulo_id,
    ex.componente_variante_id,
    a.referencia,
    a.nombre,
    a.tipo,
    ex.unidad,
    ex.cantidad_neta,
    ex.cantidad_con_merma,
    not exists (
      select 1 from public.escandallos sub
      where sub.articulo_id = ex.componente_articulo_id
        and sub.estado = 'vigente'
        and sub.eliminado_en is null
    ) as es_hoja
  from explosion ex
  join public.articulos a on a.id = ex.componente_articulo_id
  order by ex.nivel, a.referencia;
$$;

-- 3. "Dónde se usa" un componente
create or replace function public.fn_donde_se_usa(p_articulo_id text)
returns table (
  escandallo_id       text,
  articulo_padre_id   text,
  referencia_padre    text,
  nombre_padre        text,
  version             integer,
  estado              public.estado_escandallo,
  cantidad            numeric(14,4),
  merma_pct           numeric(7,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.id as escandallo_id,
    e.articulo_id as articulo_padre_id,
    a.referencia as referencia_padre,
    a.nombre as nombre_padre,
    e.version,
    e.estado,
    el.cantidad,
    el.merma_pct
  from public.escandallo_lineas el
  join public.escandallos e on e.id = el.escandallo_id and e.eliminado_en is null
  join public.articulos a on a.id = e.articulo_id and a.eliminado_en is null
  where el.componente_articulo_id = p_articulo_id
    and el.eliminado_en is null
    and (auth.uid() is null or public.fn_tiene_permiso(e.organizacion_id, 'catalogo', 'ver'))
  order by a.referencia, e.version desc;
$$;

-- 4. Cálculo de coste del escandallo (materiales hoja con mermas + operaciones + indirecto)
create or replace function public.fn_calcular_coste_escandallo(p_escandallo_id text)
returns table (
  coste_materiales  numeric(14,4),
  coste_operaciones numeric(14,4),
  coste_indirecto   numeric(14,4),
  coste_unitario    numeric(14,4)
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_esc             public.escandallos%rowtype;
  v_mat             numeric(14,4) := 0;
  v_ops             numeric(14,4) := 0;
  v_ind             numeric(14,4) := 0;
  v_total           numeric(14,4) := 0;
begin
  select * into v_esc
  from public.escandallos
  where id = p_escandallo_id and eliminado_en is null;

  if not found then
    raise exception 'Escandallo no encontrado: %', p_escandallo_id;
  end if;

  if auth.uid() is not null and not public.fn_tiene_permiso(v_esc.organizacion_id, 'catalogo', 'ver_costes') then
    raise exception 'Sin permiso para calcular costes de escandallo';
  end if;

  -- Sumar coste de todos los componentes hoja explotados para 1 unidad
  select coalesce(sum(
    round(
      ex.cantidad_con_merma * coalesce(ac.coste_medio, ac.coste_escandallo, ac.coste_compra, 0),
      4
    )
  ), 0)::numeric(14,4)
  into v_mat
  from public.fn_explotar_escandallo(p_escandallo_id, 1, v_esc.variante_id) ex
  left join public.articulos_costes ac
    on ac.articulo_id = ex.componente_articulo_id
   and (ac.variante_id is not distinct from ex.componente_variante_id or ac.variante_id is null)
   and ac.eliminado_en is null
  where ex.es_hoja = true;

  -- Sumar operaciones (tiempo_minutos / 60 * coste_hora) / cantidad_base
  select coalesce(sum(
    round(((op.tiempo_minutos / 60.0) * op.coste_hora) / v_esc.cantidad_base, 4)
  ), 0)::numeric(14,4)
  into v_ops
  from public.escandallo_operaciones op
  where op.escandallo_id = p_escandallo_id
    and op.eliminado_en is null;

  v_ind := round(v_esc.coste_indirecto / v_esc.cantidad_base, 4);
  v_total := round(v_mat + v_ops + v_ind, 4);

  -- Guardar histórico
  insert into public.escandallo_costes_historico (
    organizacion_id, escandallo_id, coste_materiales, coste_operaciones, coste_indirecto, coste_unitario, creado_por
  ) values (
    v_esc.organizacion_id, v_esc.id, v_mat, v_ops, v_ind, v_total, auth.uid()
  );

  -- Actualizar articulos_costes si es vigente o el único escandallo
  insert into public.articulos_costes (organizacion_id, articulo_id, variante_id, coste_escandallo, creado_por)
  values (v_esc.organizacion_id, v_esc.articulo_id, v_esc.variante_id, v_total, auth.uid())
  on conflict (articulo_id, coalesce(variante_id, ''))
  where eliminado_en is null
  do update set coste_escandallo = excluded.coste_escandallo, actualizado_en = now();

  coste_materiales := v_mat;
  coste_operaciones := v_ops;
  coste_indirecto := v_ind;
  coste_unitario := v_total;
  return next;
end;
$$;

-- 5. Crear nueva versión duplicando líneas y operaciones sin perder historial
create or replace function public.fn_nueva_version_escandallo(p_escandallo_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig        public.escandallos%rowtype;
  v_next_ver    integer;
  v_new_id      text;
begin
  select * into v_orig
  from public.escandallos
  where id = p_escandallo_id and eliminado_en is null;

  if not found then
    raise exception 'Escandallo origen no encontrado';
  end if;

  if auth.uid() is not null and not public.fn_tiene_permiso(v_orig.organizacion_id, 'catalogo', 'crear') then
    raise exception 'Sin permiso para versionar escandallos';
  end if;

  select coalesce(max(version), 0) + 1 into v_next_ver
  from public.escandallos
  where articulo_id = v_orig.articulo_id
    and variante_id is not distinct from v_orig.variante_id
    and eliminado_en is null;

  insert into public.escandallos (
    organizacion_id, articulo_id, variante_id, version, estado, cantidad_base, coste_indirecto, notas, creado_por
  ) values (
    v_orig.organizacion_id, v_orig.articulo_id, v_orig.variante_id, v_next_ver, 'borrador',
    v_orig.cantidad_base, v_orig.coste_indirecto, v_orig.notas, auth.uid()
  ) returning id into v_new_id;

  insert into public.escandallo_lineas (
    organizacion_id, escandallo_id, componente_articulo_id, componente_variante_id,
    cantidad, unidad, merma_pct, opcional, aplica_variantes, orden, creado_por
  )
  select
    organizacion_id, v_new_id, componente_articulo_id, componente_variante_id,
    cantidad, unidad, merma_pct, opcional, aplica_variantes, orden, auth.uid()
  from public.escandallo_lineas
  where escandallo_id = v_orig.id and eliminado_en is null;

  insert into public.escandallo_operaciones (
    organizacion_id, escandallo_id, nombre, tiempo_minutos, coste_hora, orden, creado_por
  )
  select
    organizacion_id, v_new_id, nombre, tiempo_minutos, coste_hora, orden, auth.uid()
  from public.escandallo_operaciones
  where escandallo_id = v_orig.id and eliminado_en is null;

  return v_new_id;
end;
$$;


-- >>> 20261129000015_15_ventas_documentos.sql
-- =============================================================================
-- 15: Documentos de venta, partidas, líneas, desglose fiscal y registros encadenados
-- =============================================================================

create type public.tipo_documento_venta as enum (
  'presupuesto',
  'pedido',
  'albaran',
  'factura',
  'rectificativa',
  'simplificada'
);

create type public.estado_documento_venta as enum (
  'borrador',
  'enviado',
  'aceptado',
  'rechazado',
  'caducado',
  'confirmado',
  'entregado',
  'emitida',
  'anulada'
);

create table public.documentos_venta (
  id                     text primary key default public.fn_gen_id6(),
  organizacion_id        text not null references public.organizaciones(id) on delete cascade,
  emisor_id              text not null references public.emisores(id),
  cliente_id             text references public.clientes(id),
  tipo                   public.tipo_documento_venta not null,
  serie_id               text references public.series_numeracion(id),
  numero                 integer,
  codigo_formateado      text,
  estado                 public.estado_documento_venta not null default 'borrador',
  fecha_emision          date not null default current_date,
  fecha_validez          date,
  divisa                 text not null default 'EUR',
  forma_pago_id          text references public.formas_pago(id),
  plazo_pago_id          text references public.plazos_pago(id),
  regimen_fiscal         public.regimen_fiscal_cliente not null default 'iva_general',
  aplica_irpf            boolean not null default false,
  irpf_pct               numeric(7,4) not null default 0 check (irpf_pct >= 0 and irpf_pct <= 100),
  observaciones          text,
  notas_internas         text,
  -- Versionado de presupuestos
  presupuesto_raiz_id    text references public.documentos_venta(id),
  version                integer not null default 1,
  -- Trazabilidad entre documentos y rectificativas
  documento_origen_id    text references public.documentos_venta(id),
  factura_rectificada_id text references public.documentos_venta(id),
  motivo_rectificacion   text,
  -- Snapshots congelados al emitir
  snapshot_emisor        jsonb,
  snapshot_cliente       jsonb,
  pdf_path               text,
  -- Totales calculados en servidor (NUMERIC(14,2) según Regla 02)
  subtotal_bruto         numeric(14,2) not null default 0,
  total_descuento        numeric(14,2) not null default 0,
  base_imponible         numeric(14,2) not null default 0,
  total_iva              numeric(14,2) not null default 0,
  total_recargo          numeric(14,2) not null default 0,
  total_irpf             numeric(14,2) not null default 0,
  total                  numeric(14,2) not null default 0,
  creado_en              timestamptz not null default now(),
  actualizado_en         timestamptz not null default now(),
  creado_por             uuid references auth.users(id) default auth.uid(),
  eliminado_en           timestamptz
);

create index idx_doc_venta_org on public.documentos_venta (organizacion_id);
create index idx_doc_venta_emisor on public.documentos_venta (emisor_id, tipo, fecha_emision desc);
create index idx_doc_venta_cliente on public.documentos_venta (cliente_id);
create index idx_doc_venta_estado on public.documentos_venta (organizacion_id, estado);
create unique index idx_doc_venta_serie_numero_unico
  on public.documentos_venta (emisor_id, serie_id, numero)
  where numero is not null and eliminado_en is null;

create trigger trg_doc_venta_actualizado
  before update on public.documentos_venta
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_doc_venta_auditoria
  after insert or update or delete on public.documentos_venta
  for each row execute function privado.trg_auditoria();

alter table public.documentos_venta enable row level security;

create policy doc_venta_select on public.documentos_venta
  for select to authenticated
  using (
    public.fn_es_miembro(organizacion_id)
    and public.fn_puede_emisor(emisor_id)
    and (
      (tipo in ('presupuesto', 'pedido', 'albaran') and public.fn_tiene_permiso(organizacion_id, 'ventas', 'ver'))
      or (tipo in ('factura', 'rectificativa', 'simplificada') and public.fn_tiene_permiso(organizacion_id, 'facturacion', 'ver'))
    )
  );

create policy doc_venta_insert on public.documentos_venta
  for insert to authenticated
  with check (
    public.fn_es_miembro(organizacion_id)
    and public.fn_puede_emisor(emisor_id)
    and (
      (tipo in ('presupuesto', 'pedido', 'albaran') and public.fn_tiene_permiso(organizacion_id, 'ventas', 'crear'))
      or (tipo in ('factura', 'rectificativa', 'simplificada') and public.fn_tiene_permiso(organizacion_id, 'facturacion', 'crear'))
    )
  );

create policy doc_venta_update on public.documentos_venta
  for update to authenticated
  using (
    public.fn_es_miembro(organizacion_id)
    and public.fn_puede_emisor(emisor_id)
    and (
      (tipo in ('presupuesto', 'pedido', 'albaran') and public.fn_tiene_permiso(organizacion_id, 'ventas', 'editar'))
      or (tipo in ('factura', 'rectificativa', 'simplificada') and public.fn_tiene_permiso(organizacion_id, 'facturacion', 'editar'))
    )
  )
  with check (public.fn_es_miembro(organizacion_id) and public.fn_puede_emisor(emisor_id));

create policy doc_venta_delete on public.documentos_venta
  for delete to authenticated
  using (
    estado = 'borrador'
    and public.fn_es_miembro(organizacion_id)
    and public.fn_puede_emisor(emisor_id)
    and (
      public.fn_tiene_permiso(organizacion_id, 'ventas', 'borrar')
      or public.fn_tiene_permiso(organizacion_id, 'facturacion', 'borrar')
    )
  );

-- Partidas (capítulos)
create table public.documento_partidas (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  documento_id    text not null references public.documentos_venta(id) on delete cascade,
  titulo          text not null,
  descripcion     text,
  orden           integer not null default 0,
  subtotal        numeric(14,2) not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_doc_partidas_doc on public.documento_partidas (documento_id);

alter table public.documento_partidas enable row level security;

create policy doc_partidas_select on public.documento_partidas
  for select to authenticated using (public.fn_es_miembro(organizacion_id));
create policy doc_partidas_insert on public.documento_partidas
  for insert to authenticated with check (public.fn_es_miembro(organizacion_id));
create policy doc_partidas_update on public.documento_partidas
  for update to authenticated using (public.fn_es_miembro(organizacion_id));
create policy doc_partidas_delete on public.documento_partidas
  for delete to authenticated using (public.fn_es_miembro(organizacion_id));

-- Líneas de documento
create table public.documento_lineas (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  documento_id    text not null references public.documentos_venta(id) on delete cascade,
  partida_id      text references public.documento_partidas(id) on delete set null,
  articulo_id     text references public.articulos(id),
  variante_id     text references public.articulos_variantes(id),
  descripcion     text not null,
  es_texto        boolean not null default false,
  es_opcional     boolean not null default false,
  cantidad        numeric(14,4) not null default 1,
  unidad          text not null default 'ud',
  precio_unitario numeric(14,4) not null default 0,
  descuento_pct   numeric(7,4) not null default 0 check (descuento_pct >= 0 and descuento_pct <= 100),
  iva_pct         numeric(7,4) not null default 21 check (iva_pct >= 0 and iva_pct <= 100),
  recargo_pct     numeric(7,4) not null default 0 check (recargo_pct >= 0 and recargo_pct <= 100),
  base_linea      numeric(14,2) not null default 0,
  cuota_iva       numeric(14,2) not null default 0,
  cuota_recargo   numeric(14,2) not null default 0,
  total_linea     numeric(14,2) not null default 0,
  orden           integer not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_doc_lineas_doc on public.documento_lineas (documento_id);

create trigger trg_doc_lineas_actualizado
  before update on public.documento_lineas
  for each row execute function public.fn_set_actualizado_en();

alter table public.documento_lineas enable row level security;

create policy doc_lineas_select on public.documento_lineas
  for select to authenticated using (public.fn_es_miembro(organizacion_id));
create policy doc_lineas_insert on public.documento_lineas
  for insert to authenticated with check (public.fn_es_miembro(organizacion_id));
create policy doc_lineas_update on public.documento_lineas
  for update to authenticated using (public.fn_es_miembro(organizacion_id));
create policy doc_lineas_delete on public.documento_lineas
  for delete to authenticated using (public.fn_es_miembro(organizacion_id));

-- Desglose de impuestos por tipo
create table public.documento_impuestos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  documento_id    text not null references public.documentos_venta(id) on delete cascade,
  iva_pct         numeric(7,4) not null,
  recargo_pct     numeric(7,4) not null default 0,
  base_imponible  numeric(14,2) not null,
  cuota_iva       numeric(14,2) not null,
  cuota_recargo   numeric(14,2) not null default 0
);

create index idx_doc_impuestos_doc on public.documento_impuestos (documento_id);

alter table public.documento_impuestos enable row level security;

create policy doc_impuestos_select on public.documento_impuestos
  for select to authenticated using (public.fn_es_miembro(organizacion_id));
create policy doc_impuestos_insert on public.documento_impuestos
  for insert to authenticated with check (public.fn_es_miembro(organizacion_id));
create policy doc_impuestos_update on public.documento_impuestos
  for update to authenticated using (public.fn_es_miembro(organizacion_id));
create policy doc_impuestos_delete on public.documento_impuestos
  for delete to authenticated using (public.fn_es_miembro(organizacion_id));

-- Registro encadenado de facturación (preparado para Verifactu / normativa española)
create table public.registros_facturacion (
  id                    text primary key default public.fn_gen_id6(),
  organizacion_id       text not null references public.organizaciones(id) on delete cascade,
  emisor_id             text not null references public.emisores(id),
  documento_id          text not null unique references public.documentos_venta(id),
  secuencia             bigint not null,
  codigo_factura        text not null,
  fecha_emision         date not null,
  total_factura         numeric(14,2) not null,
  hash_anterior         text,
  hash_actual           text not null,
  qr_payload            text not null,
  fecha_hora_generacion timestamptz not null default now(),
  unique (emisor_id, secuencia)
);

create index idx_reg_fact_emisor on public.registros_facturacion (emisor_id, secuencia desc);

alter table public.registros_facturacion enable row level security;

create policy reg_fact_select on public.registros_facturacion
  for select to authenticated
  using (public.fn_es_miembro(organizacion_id) and public.fn_puede_emisor(emisor_id));
create policy reg_fact_insert on public.registros_facturacion
  for insert to authenticated with check (false); -- Solo vía fn_emitir_factura
create policy reg_fact_update on public.registros_facturacion
  for update to authenticated using (false);
create policy reg_fact_delete on public.registros_facturacion
  for delete to authenticated using (false);


-- >>> 20261129000016_16_finanzas_tesoreria.sql
-- =============================================================================
-- 16: Finanzas: cuentas bancarias, vencimientos, cobros/pagos y gastos
-- =============================================================================

create type public.tipo_vencimiento as enum ('cobro', 'pago');
create type public.estado_vencimiento as enum ('pendiente', 'parcial', 'cobrado', 'vencido', 'impagado');

create table public.cuentas_bancarias (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  emisor_id       text not null references public.emisores(id),
  nombre          text not null,
  iban            text not null,
  saldo_inicial   numeric(14,2) not null default 0,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_cuentas_banc_emisor on public.cuentas_bancarias (organizacion_id, emisor_id);

create trigger trg_cuentas_banc_actualizado
  before update on public.cuentas_bancarias
  for each row execute function public.fn_set_actualizado_en();

alter table public.cuentas_bancarias enable row level security;

create policy cuentas_banc_select on public.cuentas_bancarias
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy cuentas_banc_insert on public.cuentas_bancarias
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy cuentas_banc_update on public.cuentas_bancarias
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy cuentas_banc_delete on public.cuentas_bancarias
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));

-- Gastos (tickets y facturas de gasto imputadas a un emisor)
create table public.gastos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  emisor_id       text not null references public.emisores(id),
  proveedor_id    text references public.proveedores(id),
  proveedor_nombre text not null,
  proveedor_nif   text,
  categoria       text not null default 'General',
  numero_factura  text,
  fecha           date not null default current_date,
  base_imponible  numeric(14,2) not null default 0,
  iva_pct         numeric(7,4) not null default 21,
  cuota_iva       numeric(14,2) not null default 0,
  irpf_pct        numeric(7,4) not null default 0,
  cuota_irpf      numeric(14,2) not null default 0,
  total           numeric(14,2) not null default 0,
  iva_deducible   boolean not null default true,
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'pagado')),
  archivo_path    text,
  notas           text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index idx_gastos_emisor on public.gastos (organizacion_id, emisor_id, fecha desc);

create trigger trg_gastos_actualizado
  before update on public.gastos
  for each row execute function public.fn_set_actualizado_en();

create trigger trg_gastos_auditoria
  after insert or update or delete on public.gastos
  for each row execute function privado.trg_auditoria();

alter table public.gastos enable row level security;

create policy gastos_select on public.gastos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy gastos_insert on public.gastos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy gastos_update on public.gastos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy gastos_delete on public.gastos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));

-- Vencimientos de cobro y pago
create table public.vencimientos (
  id                 text primary key default public.fn_gen_id6(),
  organizacion_id    text not null references public.organizaciones(id) on delete cascade,
  emisor_id          text not null references public.emisores(id),
  tipo               public.tipo_vencimiento not null default 'cobro',
  documento_venta_id text references public.documentos_venta(id),
  gasto_id           text references public.gastos(id),
  cliente_id         text references public.clientes(id),
  concepto           text not null,
  fecha_vencimiento  date not null,
  importe            numeric(14,2) not null,
  importe_pagado     numeric(14,2) not null default 0,
  estado             public.estado_vencimiento not null default 'pendiente',
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid(),
  eliminado_en       timestamptz
);

create index idx_vencimientos_emisor on public.vencimientos (organizacion_id, emisor_id, fecha_vencimiento);
create index idx_vencimientos_doc on public.vencimientos (documento_venta_id);

create trigger trg_vencimientos_actualizado
  before update on public.vencimientos
  for each row execute function public.fn_set_actualizado_en();

alter table public.vencimientos enable row level security;

create policy vencimientos_select on public.vencimientos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy vencimientos_insert on public.vencimientos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy vencimientos_update on public.vencimientos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy vencimientos_delete on public.vencimientos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));

-- Cobros y pagos (parciales o totales)
create table public.cobros_pagos (
  id                 text primary key default public.fn_gen_id6(),
  organizacion_id    text not null references public.organizaciones(id) on delete cascade,
  emisor_id          text not null references public.emisores(id),
  vencimiento_id     text not null references public.vencimientos(id),
  cuenta_bancaria_id text references public.cuentas_bancarias(id),
  forma_pago_id      text references public.formas_pago(id),
  tipo               public.tipo_vencimiento not null,
  fecha              date not null default current_date,
  importe            numeric(14,2) not null check (importe > 0),
  referencia         text,
  notas              text,
  creado_en          timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid()
);

create index idx_cobros_pagos_venc on public.cobros_pagos (vencimiento_id);
create index idx_cobros_pagos_emisor on public.cobros_pagos (organizacion_id, emisor_id, fecha desc);

alter table public.cobros_pagos enable row level security;

create policy cobros_pagos_select on public.cobros_pagos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy cobros_pagos_insert on public.cobros_pagos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy cobros_pagos_update on public.cobros_pagos
  for update to authenticated using (false);
create policy cobros_pagos_delete on public.cobros_pagos
  for delete to authenticated using (false);


-- >>> 20261129000017_17_facturacion_funciones.sql
-- =============================================================================
-- 17: Motor fiscal SQL, inmutabilidad de facturas, emisión atómica con hash
--     encadenado, conversión de documentos y cobros/pagos atómicos
-- =============================================================================

-- 1. Trigger de inmutabilidad en documentos_venta (Regla 02 / Verifactu)
create or replace function privado.trg_factura_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.tipo in ('factura', 'rectificativa', 'simplificada') and old.estado in ('emitida', 'anulada') then
    if tg_op = 'DELETE' then
      raise exception 'Prohibido eliminar una factura emitida (%)', old.codigo_formateado;
    end if;
    -- Permitimos únicamente guardar pdf_path o marcarla como anulada por rectificativa
    if new.estado is distinct from old.estado and new.estado = 'anulada' then
      return new;
    end if;
    if new.pdf_path is distinct from old.pdf_path
       and new.total = old.total
       and new.base_imponible = old.base_imponible
       and new.numero = old.numero
       and new.fecha_emision = old.fecha_emision then
      return new;
    end if;
    raise exception 'Factura emitida inmutable (%): crea una factura rectificativa para corregirla', old.codigo_formateado;
  end if;
  return new;
end;
$$;

create trigger trg_doc_venta_inmutable
  before update or delete on public.documentos_venta
  for each row execute function privado.trg_factura_inmutable();

create or replace function privado.trg_lineas_factura_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_doc public.documentos_venta%rowtype;
  v_id  text;
begin
  v_id := coalesce(new.documento_id, old.documento_id);
  select * into v_doc from public.documentos_venta where id = v_id;
  if v_doc.tipo in ('factura', 'rectificativa', 'simplificada') and v_doc.estado in ('emitida', 'anulada') then
    raise exception 'Prohibido modificar o eliminar líneas de una factura emitida (%)', v_doc.codigo_formateado;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger trg_doc_lineas_inmutable
  before insert or update or delete on public.documento_lineas
  for each row execute function privado.trg_lineas_factura_inmutable();

-- 2. Motor fiscal en servidor: fn_calcular_documento
create or replace function public.fn_calcular_documento(p_documento_id text)
returns public.documentos_venta
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc       public.documentos_venta%rowtype;
  v_bruto     numeric(14,2) := 0;
  v_dto       numeric(14,2) := 0;
  v_base      numeric(14,2) := 0;
  v_iva       numeric(14,2) := 0;
  v_rec       numeric(14,2) := 0;
  v_irpf      numeric(14,2) := 0;
  v_total     numeric(14,2) := 0;
begin
  select * into v_doc from public.documentos_venta where id = p_documento_id for update;
  if not found then
    raise exception 'Documento no encontrado: %', p_documento_id;
  end if;

  if v_doc.tipo in ('factura', 'rectificativa', 'simplificada') and v_doc.estado in ('emitida', 'anulada') then
    return v_doc;
  end if;

  -- Calcular cada línea no textual y no opcional
  update public.documento_lineas l
  set
    base_linea = case
      when l.es_texto or l.es_opcional then 0
      else round((l.cantidad * l.precio_unitario) * (1 - (l.descuento_pct / 100.0)), 2)
    end,
    cuota_iva = case
      when l.es_texto or l.es_opcional or v_doc.regimen_fiscal in ('exento', 'intracomunitario', 'exportacion') then 0
      else round(
        round((l.cantidad * l.precio_unitario) * (1 - (l.descuento_pct / 100.0)), 2) * (l.iva_pct / 100.0),
        2
      )
    end,
    cuota_recargo = case
      when l.es_texto or l.es_opcional or v_doc.regimen_fiscal <> 'recargo_equivalencia' then 0
      else round(
        round((l.cantidad * l.precio_unitario) * (1 - (l.descuento_pct / 100.0)), 2) * (l.recargo_pct / 100.0),
        2
      )
    end
  where l.documento_id = p_documento_id and l.eliminado_en is null;

  update public.documento_lineas l
  set total_linea = round(l.base_linea + l.cuota_iva + l.cuota_recargo, 2)
  where l.documento_id = p_documento_id and l.eliminado_en is null;

  -- Regenerar desglose de impuestos
  delete from public.documento_impuestos where documento_id = p_documento_id;

  insert into public.documento_impuestos (
    organizacion_id, documento_id, iva_pct, recargo_pct, base_imponible, cuota_iva, cuota_recargo
  )
  select
    v_doc.organizacion_id,
    p_documento_id,
    case when v_doc.regimen_fiscal in ('exento', 'intracomunitario', 'exportacion') then 0 else l.iva_pct end,
    case when v_doc.regimen_fiscal = 'recargo_equivalencia' then l.recargo_pct else 0 end,
    coalesce(sum(l.base_linea), 0),
    coalesce(sum(l.cuota_iva), 0),
    coalesce(sum(l.cuota_recargo), 0)
  from public.documento_lineas l
  where l.documento_id = p_documento_id
    and l.eliminado_en is null
    and not l.es_texto
    and not l.es_opcional
  group by 3, 4;

  -- Agregar totales de cabecera
  select
    coalesce(sum(round(l.cantidad * l.precio_unitario, 2)), 0),
    coalesce(sum(l.base_linea), 0),
    coalesce(sum(l.cuota_iva), 0),
    coalesce(sum(l.cuota_recargo), 0)
  into v_bruto, v_base, v_iva, v_rec
  from public.documento_lineas l
  where l.documento_id = p_documento_id
    and l.eliminado_en is null
    and not l.es_texto
    and not l.es_opcional;

  v_dto := round(v_bruto - v_base, 2);
  v_irpf := case when v_doc.aplica_irpf then round(v_base * (v_doc.irpf_pct / 100.0), 2) else 0 end;
  v_total := round(v_base + v_iva + v_rec - v_irpf, 2);

  update public.documentos_venta
  set
    subtotal_bruto = v_bruto,
    total_descuento = v_dto,
    base_imponible = v_base,
    total_iva = v_iva,
    total_recargo = v_rec,
    total_irpf = v_irpf,
    total = v_total,
    actualizado_en = now()
  where id = p_documento_id
  returning * into v_doc;

  return v_doc;
end;
$$;

-- 3. Emisión atómica de factura con numeración sin huecos, vencimientos y hash encadenado
create or replace function public.fn_emitir_factura(p_documento_id text)
returns public.documentos_venta
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc         public.documentos_venta%rowtype;
  v_emisor      public.emisores%rowtype;
  v_cliente     public.clientes%rowtype;
  v_serie_id    text;
  v_num         integer;
  v_cod         text;
  v_lineas_cnt  integer;
  v_prev_seq    bigint;
  v_prev_hash   text;
  v_new_hash    text;
  v_qr          text;
  v_plazo_vencs jsonb;
  v_item        jsonb;
  v_acum        numeric(14,2) := 0;
  v_imp_venc    numeric(14,2);
  v_idx         integer := 0;
  v_len         integer;
begin
  select * into v_doc from public.documentos_venta where id = p_documento_id for update;
  if not found then
    raise exception 'Documento no encontrado';
  end if;

  if auth.uid() is not null and not (
    public.fn_tiene_permiso(v_doc.organizacion_id, 'facturacion', 'emitir')
    and public.fn_puede_emisor(v_doc.emisor_id)
  ) then
    raise exception 'Sin permiso para emitir facturas en este emisor';
  end if;

  if v_doc.tipo not in ('factura', 'rectificativa', 'simplificada') then
    raise exception 'Solo se pueden emitir facturas, rectificativas o simplificadas';
  end if;

  if v_doc.estado <> 'borrador' then
    raise exception 'El documento ya fue emitido o no está en borrador';
  end if;

  select count(*) into v_lineas_cnt
  from public.documento_lineas
  where documento_id = p_documento_id and eliminado_en is null and not es_texto and not es_opcional;

  if v_lineas_cnt = 0 then
    raise exception 'No se puede emitir una factura sin líneas facturables';
  end if;

  -- Recalcular totales en servidor
  v_doc := public.fn_calcular_documento(p_documento_id);

  -- Resolver serie por defecto si no venía informada
  v_serie_id := v_doc.serie_id;
  if v_serie_id is null then
    select id into v_serie_id
    from public.series_numeracion
    where emisor_id = v_doc.emisor_id
      and tipo_documento = v_doc.tipo::text::public.tipo_documento_serie
      and ejercicio = extract(year from v_doc.fecha_emision)::integer
      and activa = true
      and eliminado_en is null
    order by por_defecto desc, creado_en asc
    limit 1;
  end if;

  if v_serie_id is null then
    raise exception 'No existe serie activa para % en el ejercicio %', v_doc.tipo, extract(year from v_doc.fecha_emision);
  end if;

  -- Reservar número correlativo atómico (FOR UPDATE)
  select r.numero, r.codigo_formateado
  into v_num, v_cod
  from public.fn_reservar_numero(v_serie_id) r;

  -- Congelar snapshots de emisor y cliente
  select * into v_emisor from public.emisores where id = v_doc.emisor_id;
  if v_doc.cliente_id is not null then
    select * into v_cliente from public.clientes where id = v_doc.cliente_id;
  end if;

  update public.documentos_venta
  set
    serie_id = v_serie_id,
    numero = v_num,
    codigo_formateado = v_cod,
    estado = 'emitida',
    snapshot_emisor = jsonb_build_object(
      'nif', v_emisor.nif,
      'nombre_fiscal', v_emisor.nombre_fiscal,
      'direccion', v_emisor.direccion,
      'ciudad', v_emisor.ciudad,
      'codigo_postal', v_emisor.codigo_postal,
      'iban', v_emisor.iban,
      'pie_legal', v_emisor.pie_legal
    ),
    snapshot_cliente = case when v_doc.cliente_id is not null then jsonb_build_object(
      'nif', v_cliente.nif,
      'nombre', v_cliente.nombre,
      'email', v_cliente.email
    ) else null end,
    actualizado_en = now()
  where id = p_documento_id
  returning * into v_doc;

  -- Registro encadenado SHA-256 (preparado para Verifactu)
  select secuencia, hash_actual
  into v_prev_seq, v_prev_hash
  from public.registros_facturacion
  where emisor_id = v_doc.emisor_id
  order by secuencia desc
  limit 1;

  v_prev_seq := coalesce(v_prev_seq, 0) + 1;
  v_new_hash := encode(
    extensions.digest(
      concat_ws('|', v_emisor.nif, v_cod, v_doc.fecha_emision::text, v_doc.total::text, coalesce(v_prev_hash, 'GENESIS')),
      'sha256'
    ),
    'hex'
  );
  v_qr := concat('NIF=', v_emisor.nif, '&NUM=', v_cod, '&FECHA=', v_doc.fecha_emision::text, '&IMP=', v_doc.total::text, '&HASH=', left(v_new_hash, 16));

  insert into public.registros_facturacion (
    organizacion_id, emisor_id, documento_id, secuencia, codigo_factura,
    fecha_emision, total_factura, hash_anterior, hash_actual, qr_payload
  ) values (
    v_doc.organizacion_id, v_doc.emisor_id, v_doc.id, v_prev_seq, v_cod,
    v_doc.fecha_emision, v_doc.total, v_prev_hash, v_new_hash, v_qr
  );

  -- Generar vencimientos según plazo de pago (si total > 0)
  if v_doc.total > 0 then
    select vencimientos into v_plazo_vencs
    from public.plazos_pago
    where id = v_doc.plazo_pago_id;

    if v_plazo_vencs is null or jsonb_array_length(v_plazo_vencs) = 0 then
      v_plazo_vencs := '[{"dias": 0, "porcentaje": 100}]'::jsonb;
    end if;

    v_len := jsonb_array_length(v_plazo_vencs);
    for v_item in select * from jsonb_array_elements(v_plazo_vencs)
    loop
      v_idx := v_idx + 1;
      if v_idx = v_len then
        v_imp_venc := round(v_doc.total - v_acum, 2);
      else
        v_imp_venc := round(v_doc.total * ((v_item ->> 'porcentaje')::numeric / 100.0), 2);
        v_acum := v_acum + v_imp_venc;
      end if;

      insert into public.vencimientos (
        organizacion_id, emisor_id, tipo, documento_venta_id, cliente_id,
        concepto, fecha_vencimiento, importe, creado_por
      ) values (
        v_doc.organizacion_id, v_doc.emisor_id, 'cobro', v_doc.id, v_doc.cliente_id,
        'Factura ' || v_cod || ' (' || v_idx || '/' || v_len || ')',
        v_doc.fecha_emision + ((v_item ->> 'dias')::integer),
        v_imp_venc, auth.uid()
      );
    end loop;
  end if;

  return v_doc;
end;
$$;

-- 4. Conversión encadenada Presupuesto -> Pedido -> Albarán -> Factura
create or replace function public.fn_convertir_documento(
  p_origen_id    text,
  p_tipo_destino public.tipo_documento_venta
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig   public.documentos_venta%rowtype;
  v_new_id text;
begin
  select * into v_orig from public.documentos_venta where id = p_origen_id and eliminado_en is null;
  if not found then
    raise exception 'Documento origen no encontrado';
  end if;

  insert into public.documentos_venta (
    organizacion_id, emisor_id, cliente_id, tipo, estado, fecha_emision,
    divisa, forma_pago_id, plazo_pago_id, regimen_fiscal, aplica_irpf, irpf_pct,
    observaciones, documento_origen_id, creado_por
  ) values (
    v_orig.organizacion_id, v_orig.emisor_id, v_orig.cliente_id, p_tipo_destino, 'borrador', current_date,
    v_orig.divisa, v_orig.forma_pago_id, v_orig.plazo_pago_id, v_orig.regimen_fiscal, v_orig.aplica_irpf, v_orig.irpf_pct,
    v_orig.observaciones, v_orig.id, auth.uid()
  ) returning id into v_new_id;

  insert into public.documento_lineas (
    organizacion_id, documento_id, articulo_id, variante_id, descripcion,
    es_texto, es_opcional, cantidad, unidad, precio_unitario, descuento_pct,
    iva_pct, recargo_pct, orden, creado_por
  )
  select
    organizacion_id, v_new_id, articulo_id, variante_id, descripcion,
    es_texto, es_opcional, cantidad, unidad, precio_unitario, descuento_pct,
    iva_pct, recargo_pct, orden, auth.uid()
  from public.documento_lineas
  where documento_id = v_orig.id and eliminado_en is null and not es_opcional;

  perform public.fn_calcular_documento(v_new_id);
  return v_new_id;
end;
$$;

-- 5. Registrar cobro o pago atómicamente actualizando estado del vencimiento
create or replace function public.fn_registrar_cobro_pago(
  p_vencimiento_id     text,
  p_importe            numeric,
  p_fecha              date default current_date,
  p_cuenta_bancaria_id text default null,
  p_forma_pago_id      text default null,
  p_referencia         text default null
)
returns public.vencimientos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venc   public.vencimientos%rowtype;
  v_pagado numeric(14,2);
  v_estado public.estado_vencimiento;
begin
  select * into v_venc from public.vencimientos where id = p_vencimiento_id for update;
  if not found then
    raise exception 'Vencimiento no encontrado';
  end if;

  if auth.uid() is not null and not (
    public.fn_tiene_permiso(v_venc.organizacion_id, 'finanzas', 'crear')
    and public.fn_puede_emisor(v_venc.emisor_id)
  ) then
    raise exception 'Sin permiso para registrar cobros/pagos';
  end if;

  if p_importe <= 0 then
    raise exception 'El importe debe ser positivo';
  end if;

  insert into public.cobros_pagos (
    organizacion_id, emisor_id, vencimiento_id, cuenta_bancaria_id,
    forma_pago_id, tipo, fecha, importe, referencia, creado_por
  ) values (
    v_venc.organizacion_id, v_venc.emisor_id, v_venc.id, p_cuenta_bancaria_id,
    p_forma_pago_id, v_venc.tipo, p_fecha, round(p_importe, 2), p_referencia, auth.uid()
  );

  v_pagado := round(v_venc.importe_pagado + p_importe, 2);
  if v_pagado >= v_venc.importe then
    v_estado := 'cobrado';
  else
    v_estado := 'parcial';
  end if;

  update public.vencimientos
  set importe_pagado = v_pagado, estado = v_estado, actualizado_en = now()
  where id = p_vencimiento_id
  returning * into v_venc;

  return v_venc;
end;
$$;


-- >>> 20261129000018_18_stock_almacenes_ledger.sql
-- =============================================================================
-- 18: Almacenes, ubicaciones, lotes, series, libro mayor inmutable y existencias
-- =============================================================================

create type public.tipo_almacen as enum ('normal', 'produccion', 'transito', 'devoluciones');
create type public.tipo_movimiento_stock as enum (
  'compra',
  'venta',
  'fabricacion_consumo',
  'fabricacion_entrada',
  'traspaso',
  'ajuste',
  'devolucion'
);

create table public.almacenes (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  codigo          text not null,
  nombre          text not null,
  tipo            public.tipo_almacen not null default 'normal',
  direccion       text,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_almacenes_org on public.almacenes (organizacion_id);

create trigger trg_almacenes_actualizado
  before update on public.almacenes
  for each row execute function public.fn_set_actualizado_en();

alter table public.almacenes enable row level security;

create policy almacenes_select on public.almacenes
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy almacenes_insert on public.almacenes
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy almacenes_update on public.almacenes
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy almacenes_delete on public.almacenes
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'borrar'));

create table public.ubicaciones (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  almacen_id      text not null references public.almacenes(id) on delete cascade,
  codigo          text not null,
  descripcion     text,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (almacen_id, codigo)
);

create index idx_ubicaciones_almacen on public.ubicaciones (almacen_id);

alter table public.ubicaciones enable row level security;

create policy ubicaciones_select on public.ubicaciones
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy ubicaciones_insert on public.ubicaciones
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy ubicaciones_update on public.ubicaciones
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy ubicaciones_delete on public.ubicaciones
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'borrar'));

create table public.lotes (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  articulo_id     text not null references public.articulos(id),
  variante_id     text references public.articulos_variantes(id),
  codigo          text not null,
  proveedor_id    text references public.proveedores(id),
  fecha_recepcion date not null default current_date,
  fecha_caducidad date,
  notas           text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  unique (organizacion_id, articulo_id, codigo)
);

create index idx_lotes_org on public.lotes (organizacion_id, articulo_id);

alter table public.lotes enable row level security;

create policy lotes_select on public.lotes
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy lotes_insert on public.lotes
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'crear'));
create policy lotes_update on public.lotes
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy lotes_delete on public.lotes
  for delete to authenticated using (false);

create table public.series_producto (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  articulo_id     text not null references public.articulos(id),
  variante_id     text references public.articulos_variantes(id),
  lote_id         text references public.lotes(id),
  numero_serie    text not null,
  mac_address     text,
  estado          text not null default 'disponible' check (estado in ('disponible', 'reservado', 'entregado', 'devuelto')),
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  unique (organizacion_id, numero_serie)
);

create index idx_series_prod_org on public.series_producto (organizacion_id, articulo_id);

alter table public.series_producto enable row level security;

create policy series_prod_select on public.series_producto
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy series_prod_insert on public.series_producto
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'crear'));
create policy series_prod_update on public.series_producto
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'editar'));
create policy series_prod_delete on public.series_producto
  for delete to authenticated using (false);

-- LIBRO MAYOR INMUTABLE DE STOCK (Regla 02: solo inserción)
create table public.movimientos_stock (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  articulo_id     text not null references public.articulos(id),
  variante_id     text references public.articulos_variantes(id),
  almacen_id      text not null references public.almacenes(id),
  ubicacion_id    text references public.ubicaciones(id),
  lote_id         text references public.lotes(id),
  serie_id        text references public.series_producto(id),
  cantidad        numeric(14,4) not null check (cantidad <> 0),
  coste_unitario  numeric(14,4) not null default 0 check (coste_unitario >= 0),
  tipo            public.tipo_movimiento_stock not null,
  origen_tipo     text,
  origen_id       text,
  notas           text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid()
);

create index idx_mov_stock_org on public.movimientos_stock (organizacion_id, creado_en desc);
create index idx_mov_stock_art_alm on public.movimientos_stock (articulo_id, almacen_id);
create index idx_mov_stock_lote on public.movimientos_stock (lote_id);

alter table public.movimientos_stock enable row level security;

create policy mov_stock_select on public.movimientos_stock
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy mov_stock_insert on public.movimientos_stock
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'stock', 'crear'));
create policy mov_stock_update on public.movimientos_stock
  for update to authenticated using (false);
create policy mov_stock_delete on public.movimientos_stock
  for delete to authenticated using (false);

-- Tabla derivada de existencias (mantenida automáticamente por trigger)
create table public.existencias (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  articulo_id     text not null references public.articulos(id),
  variante_id     text references public.articulos_variantes(id),
  almacen_id      text not null references public.almacenes(id),
  fisico          numeric(14,4) not null default 0,
  reservado       numeric(14,4) not null default 0,
  disponible      numeric(14,4) generated always as (fisico - reservado) stored,
  coste_medio     numeric(14,4) not null default 0,
  actualizado_en  timestamptz not null default now()
);

create unique index idx_existencias_unico
  on public.existencias (articulo_id, coalesce(variante_id, ''), almacen_id);
create index idx_existencias_org on public.existencias (organizacion_id, almacen_id);

alter table public.existencias enable row level security;

create policy existencias_select on public.existencias
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'stock', 'ver'));
create policy existencias_insert on public.existencias
  for insert to authenticated with check (false); -- Solo vía trigger
create policy existencias_update on public.existencias
  for update to authenticated using (false);
create policy existencias_delete on public.existencias
  for delete to authenticated using (false);


-- >>> 20261129000019_19_produccion_trazabilidad.sql
-- =============================================================================
-- 19: Órdenes de fabricación, reservas y trazabilidad de consumos
-- =============================================================================

create type public.estado_orden_fabricacion as enum (
  'borrador',
  'confirmada',
  'en_curso',
  'terminada',
  'cancelada'
);

create table public.ordenes_fabricacion (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  codigo            text not null,
  articulo_id       text not null references public.articulos(id),
  variante_id       text references public.articulos_variantes(id),
  escandallo_id     text not null references public.escandallos(id),
  cantidad          numeric(14,4) not null check (cantidad > 0),
  almacen_origen_id text not null references public.almacenes(id),
  almacen_destino_id text not null references public.almacenes(id),
  estado            public.estado_orden_fabricacion not null default 'borrador',
  lote_salida_id    text references public.lotes(id),
  fecha_prevista    date default current_date,
  fecha_fin         timestamptz,
  notas             text,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_of_org on public.ordenes_fabricacion (organizacion_id, estado);

create trigger trg_of_actualizado
  before update on public.ordenes_fabricacion
  for each row execute function public.fn_set_actualizado_en();

alter table public.ordenes_fabricacion enable row level security;

create policy of_select on public.ordenes_fabricacion
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'produccion', 'ver'));
create policy of_insert on public.ordenes_fabricacion
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'produccion', 'crear'));
create policy of_update on public.ordenes_fabricacion
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'produccion', 'editar'));
create policy of_delete on public.ordenes_fabricacion
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'produccion', 'borrar'));

-- Trazabilidad de consumos (qué lotes de componentes forman cada lote/dispositivo fabricado)
create table public.trazabilidad_consumos (
  id                     text primary key default public.fn_gen_id6(),
  organizacion_id        text not null references public.organizaciones(id) on delete cascade,
  orden_fabricacion_id   text not null references public.ordenes_fabricacion(id) on delete cascade,
  lote_final_id          text references public.lotes(id),
  serie_final_id         text references public.series_producto(id),
  articulo_componente_id text not null references public.articulos(id),
  lote_componente_id     text references public.lotes(id),
  cantidad_consumida     numeric(14,4) not null check (cantidad_consumida > 0),
  creado_en              timestamptz not null default now(),
  creado_por             uuid references auth.users(id) default auth.uid()
);

create index idx_traza_lote_final on public.trazabilidad_consumos (lote_final_id);
create index idx_traza_lote_comp on public.trazabilidad_consumos (lote_componente_id);

alter table public.trazabilidad_consumos enable row level security;

create policy traza_select on public.trazabilidad_consumos
  for select to authenticated
  using (
    public.fn_tiene_permiso(organizacion_id, 'stock', 'ver')
    or public.fn_tiene_permiso(organizacion_id, 'produccion', 'ver')
  );
create policy traza_insert on public.trazabilidad_consumos
  for insert to authenticated with check (false); -- Solo vía fn_terminar_orden_fabricacion
create policy traza_update on public.trazabilidad_consumos
  for update to authenticated using (false);
create policy traza_delete on public.trazabilidad_consumos
  for delete to authenticated using (false);


-- >>> 20261129000020_20_stock_produccion_funciones.sql
-- =============================================================================
-- 20: Triggers de inmutabilidad y existencias + RPCs de stock, fabricación y trazabilidad
-- =============================================================================

-- 1. Inmutabilidad estricta en movimientos_stock
create or replace function privado.trg_movimientos_stock_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Los movimientos de stock son inmutables (%): registra un movimiento de ajuste o devolución', tg_op;
end;
$$;

create trigger trg_mov_stock_no_update_delete
  before update or delete on public.movimientos_stock
  for each row execute function privado.trg_movimientos_stock_inmutable();

-- 2. Trigger de existencias y coste medio ponderado
create or replace function privado.trg_actualizar_existencias()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ex            public.existencias%rowtype;
  v_nuevo_fisico  numeric(14,4);
  v_nuevo_coste   numeric(14,4);
begin
  select * into v_ex
  from public.existencias
  where articulo_id = new.articulo_id
    and variante_id is not distinct from new.variante_id
    and almacen_id = new.almacen_id
  for update;

  if not found then
    v_nuevo_fisico := new.cantidad;
    v_nuevo_coste := case when new.cantidad > 0 then new.coste_unitario else 0 end;

    insert into public.existencias (
      organizacion_id, articulo_id, variante_id, almacen_id, fisico, coste_medio
    ) values (
      new.organizacion_id, new.articulo_id, new.variante_id, new.almacen_id, v_nuevo_fisico, v_nuevo_coste
    );
  else
    v_nuevo_fisico := round(v_ex.fisico + new.cantidad, 4);
    if new.cantidad > 0 and new.coste_unitario > 0 and v_nuevo_fisico > 0 then
      v_nuevo_coste := round(
        ((greatest(v_ex.fisico, 0) * v_ex.coste_medio) + (new.cantidad * new.coste_unitario))
        / (greatest(v_ex.fisico, 0) + new.cantidad),
        4
      );
    else
      v_nuevo_coste := v_ex.coste_medio;
    end if;

    update public.existencias
    set fisico = v_nuevo_fisico, coste_medio = v_nuevo_coste, actualizado_en = now()
    where id = v_ex.id;
  end if;

  return new;
end;
$$;

create trigger trg_mov_stock_existencias
  after insert on public.movimientos_stock
  for each row execute function privado.trg_actualizar_existencias();

-- 3. Traspaso atómico entre dos almacenes
create or replace function public.fn_traspaso_stock(
  p_organizacion_id   text,
  p_articulo_id       text,
  p_almacen_origen_id text,
  p_almacen_dest_id   text,
  p_cantidad          numeric,
  p_lote_id           text default null,
  p_notas             text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coste numeric(14,4) := 0;
begin
  if p_cantidad <= 0 then
    raise exception 'La cantidad a traspasar debe ser positiva';
  end if;
  if p_almacen_origen_id = p_almacen_dest_id then
    raise exception 'El almacén de origen y destino deben ser distintos';
  end if;
  if auth.uid() is not null and not public.fn_tiene_permiso(p_organizacion_id, 'stock', 'crear') then
    raise exception 'Sin permiso para mover stock';
  end if;

  select coalesce(coste_medio, 0) into v_coste
  from public.existencias
  where articulo_id = p_articulo_id and almacen_id = p_almacen_origen_id and variante_id is null;

  insert into public.movimientos_stock (
    organizacion_id, articulo_id, almacen_id, lote_id, cantidad, coste_unitario, tipo, notas, creado_por
  ) values
    (p_organizacion_id, p_articulo_id, p_almacen_origen_id, p_lote_id, -p_cantidad, coalesce(v_coste, 0), 'traspaso', p_notas, auth.uid()),
    (p_organizacion_id, p_articulo_id, p_almacen_dest_id,   p_lote_id,  p_cantidad, coalesce(v_coste, 0), 'traspaso', p_notas, auth.uid());

  return true;
end;
$$;

-- 4. Terminar orden de fabricación: consumo de componentes + entrada con lote + trazabilidad
create or replace function public.fn_terminar_orden_fabricacion(
  p_of_id               text,
  p_codigo_lote_salida  text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_of           public.ordenes_fabricacion%rowtype;
  v_lote_salida  text;
  v_comp         record;
  v_lote_comp    text;
  v_coste_total  numeric(14,4) := 0;
  v_coste_comp   numeric(14,4);
begin
  select * into v_of from public.ordenes_fabricacion where id = p_of_id for update;
  if not found then
    raise exception 'Orden de fabricación no encontrada';
  end if;

  if auth.uid() is not null and not public.fn_tiene_permiso(v_of.organizacion_id, 'produccion', 'aprobar') then
    raise exception 'Sin permiso para terminar órdenes de fabricación';
  end if;

  if v_of.estado in ('terminada', 'cancelada') then
    raise exception 'La orden ya está %', v_of.estado;
  end if;

  -- Crear lote de producto terminado
  insert into public.lotes (organizacion_id, articulo_id, variante_id, codigo, creado_por)
  values (v_of.organizacion_id, v_of.articulo_id, v_of.variante_id, trim(p_codigo_lote_salida), auth.uid())
  returning id into v_lote_salida;

  -- Consumir todos los componentes hoja explotados del escandallo
  for v_comp in
    select * from public.fn_explotar_escandallo(v_of.escandallo_id, v_of.cantidad, v_of.variante_id)
    where es_hoja = true
  loop
    -- Seleccionar último lote disponible del componente (si existe) para trazabilidad
    select l.id into v_lote_comp
    from public.lotes l
    where l.organizacion_id = v_of.organizacion_id
      and l.articulo_id = v_comp.componente_articulo_id
    order by l.fecha_recepcion desc, l.creado_en desc
    limit 1;

    select coalesce(ex.coste_medio, 0) into v_coste_comp
    from public.existencias ex
    where ex.articulo_id = v_comp.componente_articulo_id
      and ex.almacen_id = v_of.almacen_origen_id
      and ex.variante_id is null;

    v_coste_comp := coalesce(v_coste_comp, 0);
    v_coste_total := v_coste_total + round(v_comp.cantidad_con_merma * v_coste_comp, 4);

    insert into public.movimientos_stock (
      organizacion_id, articulo_id, almacen_id, lote_id, cantidad, coste_unitario,
      tipo, origen_tipo, origen_id, notas, creado_por
    ) values (
      v_of.organizacion_id, v_comp.componente_articulo_id, v_of.almacen_origen_id, v_lote_comp,
      -v_comp.cantidad_con_merma, v_coste_comp,
      'fabricacion_consumo', 'orden_fabricacion', v_of.id, 'Consumo OF ' || v_of.codigo, auth.uid()
    );

    insert into public.trazabilidad_consumos (
      organizacion_id, orden_fabricacion_id, lote_final_id,
      articulo_componente_id, lote_componente_id, cantidad_consumida, creado_por
    ) values (
      v_of.organizacion_id, v_of.id, v_lote_salida,
      v_comp.componente_articulo_id, v_lote_comp, v_comp.cantidad_con_merma, auth.uid()
    );
  end loop;

  -- Entrada del producto terminado
  insert into public.movimientos_stock (
    organizacion_id, articulo_id, variante_id, almacen_id, lote_id, cantidad, coste_unitario,
    tipo, origen_tipo, origen_id, notas, creado_por
  ) values (
    v_of.organizacion_id, v_of.articulo_id, v_of.variante_id, v_of.almacen_destino_id, v_lote_salida,
    v_of.cantidad, round(v_coste_total / v_of.cantidad, 4),
    'fabricacion_entrada', 'orden_fabricacion', v_of.id, 'Fabricación OF ' || v_of.codigo, auth.uid()
  );

  update public.ordenes_fabricacion
  set estado = 'terminada', lote_salida_id = v_lote_salida, fecha_fin = now(), actualizado_en = now()
  where id = v_of.id;

  return v_lote_salida;
end;
$$;

-- 5. Trazabilidad hacia atrás (de un lote fabricado a sus lotes de componentes)
create or replace function public.fn_trazabilidad_hacia_atras(p_lote_id text)
returns table (
  orden_codigo          text,
  componente_referencia text,
  componente_nombre     text,
  lote_componente       text,
  cantidad_consumida    numeric(14,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ofab.codigo as orden_codigo,
    a.referencia as componente_referencia,
    a.nombre as componente_nombre,
    coalesce(lc.codigo, 'SIN-LOTE') as lote_componente,
    tc.cantidad_consumida
  from public.trazabilidad_consumos tc
  join public.ordenes_fabricacion ofab on ofab.id = tc.orden_fabricacion_id
  join public.articulos a on a.id = tc.articulo_componente_id
  left join public.lotes lc on lc.id = tc.lote_componente_id
  where tc.lote_final_id = p_lote_id
    and (auth.uid() is null or public.fn_tiene_permiso(tc.organizacion_id, 'stock', 'ver'));
$$;

-- 6. Trazabilidad hacia delante (de un lote de componente a los lotes finales afectados)
create or replace function public.fn_trazabilidad_hacia_delante(p_lote_componente_id text)
returns table (
  orden_codigo        text,
  producto_referencia text,
  producto_nombre     text,
  lote_final          text,
  cantidad_consumida  numeric(14,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ofab.codigo as orden_codigo,
    a.referencia as producto_referencia,
    a.nombre as producto_nombre,
    coalesce(lf.codigo, 'SIN-LOTE') as lote_final,
    tc.cantidad_consumida
  from public.trazabilidad_consumos tc
  join public.ordenes_fabricacion ofab on ofab.id = tc.orden_fabricacion_id
  join public.articulos a on a.id = ofab.articulo_id
  left join public.lotes lf on lf.id = tc.lote_final_id
  where tc.lote_componente_id = p_lote_componente_id
    and (auth.uid() is null or public.fn_tiene_permiso(tc.organizacion_id, 'stock', 'ver'));
$$;


-- >>> 20261129000021_21_compras_proveedores.sql
-- =============================================================================
-- 21: Pedidos de compra, líneas, recepción atómica con lote y reposición sugerida
-- =============================================================================

create type public.estado_pedido_compra as enum (
  'borrador',
  'enviado',
  'recibido_parcial',
  'recibido',
  'cancelado'
);

create table public.pedidos_compra (
  id                 text primary key default public.fn_gen_id6(),
  organizacion_id    text not null references public.organizaciones(id) on delete cascade,
  emisor_id          text not null references public.emisores(id),
  proveedor_id       text not null references public.proveedores(id),
  almacen_destino_id text not null references public.almacenes(id),
  codigo             text not null,
  estado             public.estado_pedido_compra not null default 'borrador',
  fecha_pedido       date not null default current_date,
  fecha_prevista     date,
  base_imponible     numeric(14,2) not null default 0,
  total_iva          numeric(14,2) not null default 0,
  total              numeric(14,2) not null default 0,
  notas              text,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid(),
  eliminado_en       timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_ped_compra_org on public.pedidos_compra (organizacion_id, estado);
create index idx_ped_compra_emisor on public.pedidos_compra (emisor_id);

create trigger trg_ped_compra_actualizado
  before update on public.pedidos_compra
  for each row execute function public.fn_set_actualizado_en();

alter table public.pedidos_compra enable row level security;

create policy ped_compra_select on public.pedidos_compra
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'ver') and public.fn_puede_emisor(emisor_id));
create policy ped_compra_insert on public.pedidos_compra
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'compras', 'crear') and public.fn_puede_emisor(emisor_id));
create policy ped_compra_update on public.pedidos_compra
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar') and public.fn_puede_emisor(emisor_id));
create policy ped_compra_delete on public.pedidos_compra
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'borrar') and public.fn_puede_emisor(emisor_id));

create table public.pedidos_compra_lineas (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  pedido_compra_id  text not null references public.pedidos_compra(id) on delete cascade,
  articulo_id       text not null references public.articulos(id),
  descripcion       text not null,
  cantidad_pedida   numeric(14,4) not null check (cantidad_pedida > 0),
  cantidad_recibida numeric(14,4) not null default 0 check (cantidad_recibida >= 0),
  coste_unitario    numeric(14,4) not null default 0 check (coste_unitario >= 0),
  iva_pct           numeric(7,4) not null default 21,
  base_linea        numeric(14,2) generated always as (round(cantidad_pedida * coste_unitario, 2)) stored,
  cuota_iva         numeric(14,2) generated always as (round(round(cantidad_pedida * coste_unitario, 2) * (iva_pct / 100.0), 2)) stored,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz
);

create index idx_ped_compra_lin_ped on public.pedidos_compra_lineas (pedido_compra_id);

alter table public.pedidos_compra_lineas enable row level security;

create policy ped_compra_lin_select on public.pedidos_compra_lineas
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'compras', 'ver'));
create policy ped_compra_lin_insert on public.pedidos_compra_lineas
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'compras', 'crear'));
create policy ped_compra_lin_update on public.pedidos_compra_lineas
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar'));
create policy ped_compra_lin_delete on public.pedidos_compra_lineas
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'compras', 'borrar'));

-- Recepción atómica de pedido de compra: entra al almacén con lote y actualiza costes
create or replace function public.fn_recibir_pedido_compra(
  p_pedido_id   text,
  p_codigo_lote text default null
)
returns public.pedidos_compra
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ped      public.pedidos_compra%rowtype;
  v_lin      record;
  v_pend     numeric(14,4);
  v_lote_id  text;
begin
  select * into v_ped from public.pedidos_compra where id = p_pedido_id for update;
  if not found then
    raise exception 'Pedido de compra no encontrado';
  end if;

  if auth.uid() is not null and not (
    public.fn_tiene_permiso(v_ped.organizacion_id, 'compras', 'aprobar')
    or public.fn_tiene_permiso(v_ped.organizacion_id, 'stock', 'crear')
  ) then
    raise exception 'Sin permiso para recibir pedidos de compra';
  end if;

  if v_ped.estado in ('recibido', 'cancelado') then
    raise exception 'El pedido ya está %', v_ped.estado;
  end if;

  for v_lin in
    select * from public.pedidos_compra_lineas
    where pedido_compra_id = p_pedido_id and eliminado_en is null
  loop
    v_pend := round(v_lin.cantidad_pedida - v_lin.cantidad_recibida, 4);
    if v_pend > 0 then
      v_lote_id := null;
      if trim(coalesce(p_codigo_lote, '')) <> '' then
        insert into public.lotes (organizacion_id, articulo_id, codigo, proveedor_id, creado_por)
        values (v_ped.organizacion_id, v_lin.articulo_id, trim(p_codigo_lote), v_ped.proveedor_id, auth.uid())
        on conflict (organizacion_id, articulo_id, codigo) do update set proveedor_id = excluded.proveedor_id
        returning id into v_lote_id;
      end if;

      insert into public.movimientos_stock (
        organizacion_id, articulo_id, almacen_id, lote_id, cantidad, coste_unitario,
        tipo, origen_tipo, origen_id, notas, creado_por
      ) values (
        v_ped.organizacion_id, v_lin.articulo_id, v_ped.almacen_destino_id, v_lote_id,
        v_pend, v_lin.coste_unitario,
        'compra', 'pedido_compra', v_ped.id, 'Recepción ' || v_ped.codigo, auth.uid()
      );

      insert into public.articulos_costes (organizacion_id, articulo_id, coste_compra, creado_por)
      values (v_ped.organizacion_id, v_lin.articulo_id, v_lin.coste_unitario, auth.uid())
      on conflict (articulo_id, coalesce(variante_id, ''))
      where eliminado_en is null
      do update set coste_compra = excluded.coste_compra, actualizado_en = now();

      update public.pedidos_compra_lineas
      set cantidad_recibida = cantidad_pedida, actualizado_en = now()
      where id = v_lin.id;
    end if;
  end loop;

  update public.pedidos_compra
  set estado = 'recibido', actualizado_en = now()
  where id = p_pedido_id
  returning * into v_ped;

  return v_ped;
end;
$$;

-- Reposición sugerida: stock mínimo + necesidades de OF pendientes - disponible - en tránsito
create or replace function public.fn_reposicion_sugerida(p_organizacion_id text)
returns table (
  articulo_id          text,
  referencia           text,
  nombre               text,
  stock_disponible     numeric(14,4),
  stock_minimo         numeric(14,4),
  necesidad_of         numeric(14,4),
  en_pedido_compra     numeric(14,4),
  cantidad_sugerida    numeric(14,4)
)
language sql
stable
security definer
set search_path = ''
as $$
  with disp as (
    select articulo_id, coalesce(sum(disponible), 0)::numeric(14,4) as disponible
    from public.existencias
    where organizacion_id = p_organizacion_id and variante_id is null
    group by articulo_id
  ),
  en_curso_compra as (
    select l.articulo_id, coalesce(sum(greatest(l.cantidad_pedida - l.cantidad_recibida, 0)), 0)::numeric(14,4) as pendiente
    from public.pedidos_compra_lineas l
    join public.pedidos_compra p on p.id = l.pedido_compra_id
    where p.organizacion_id = p_organizacion_id
      and p.estado in ('borrador', 'enviado', 'recibido_parcial')
      and p.eliminado_en is null
      and l.eliminado_en is null
    group by l.articulo_id
  ),
  nec_of as (
    select
      ex.componente_articulo_id as articulo_id,
      coalesce(sum(ex.cantidad_con_merma), 0)::numeric(14,4) as necesario
    from public.ordenes_fabricacion ofab
    cross join lateral public.fn_explotar_escandallo(ofab.escandallo_id, ofab.cantidad, ofab.variante_id) ex
    where ofab.organizacion_id = p_organizacion_id
      and ofab.estado in ('borrador', 'confirmada', 'en_curso')
      and ofab.eliminado_en is null
      and ex.es_hoja = true
    group by ex.componente_articulo_id
  )
  select
    a.id as articulo_id,
    a.referencia,
    a.nombre,
    coalesce(d.disponible, 0) as stock_disponible,
    a.stock_minimo,
    coalesce(n.necesario, 0) as necesidad_of,
    coalesce(c.pendiente, 0) as en_pedido_compra,
    round(
      greatest((a.stock_minimo + coalesce(n.necesario, 0)) - (coalesce(d.disponible, 0) + coalesce(c.pendiente, 0)), 0),
      4
    ) as cantidad_sugerida
  from public.articulos a
  left join disp d on d.articulo_id = a.id
  left join nec_of n on n.articulo_id = a.id
  left join en_curso_compra c on c.articulo_id = a.id
  where a.organizacion_id = p_organizacion_id
    and a.controla_stock = true
    and a.activo = true
    and a.eliminado_en is null
    and (auth.uid() is null or public.fn_tiene_permiso(p_organizacion_id, 'compras', 'ver'))
    and ((a.stock_minimo + coalesce(n.necesario, 0)) - (coalesce(d.disponible, 0) + coalesce(c.pendiente, 0))) > 0
  order by cantidad_sugerida desc;
$$;


-- >>> 20261129000022_22_integraciones_webhooks.sql
-- =============================================================================
-- 22: Integraciones, webhooks idempotentes y movimientos bancarios (conciliación)
-- =============================================================================

create type public.proveedor_integracion as enum ('shopify', 'meta_ads', 'gmail', 'banca');
create type public.estado_webhook as enum ('pendiente', 'procesado', 'fallido');

create table public.integraciones_config (
  id                text primary key default public.fn_gen_id6(),
  organizacion_id   text not null references public.organizaciones(id) on delete cascade,
  proveedor         public.proveedor_integracion not null,
  emisor_defecto_id text references public.emisores(id),
  activa            boolean not null default false,
  ajustes           jsonb not null default '{}'::jsonb,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  creado_por        uuid references auth.users(id) default auth.uid(),
  eliminado_en      timestamptz,
  unique (organizacion_id, proveedor)
);

create trigger trg_integraciones_actualizado
  before update on public.integraciones_config
  for each row execute function public.fn_set_actualizado_en();

alter table public.integraciones_config enable row level security;

create policy integraciones_select on public.integraciones_config
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'ver'));
create policy integraciones_insert on public.integraciones_config
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear'));
create policy integraciones_update on public.integraciones_config
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'editar'));
create policy integraciones_delete on public.integraciones_config
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'configuracion', 'borrar'));

-- Idempotencia y auditoría de webhooks (skill edge-webhook-sync)
create table public.webhook_eventos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text references public.organizaciones(id) on delete cascade,
  proveedor       text not null,
  evento_id       text not null,
  topic           text,
  payload         jsonb not null default '{}'::jsonb,
  estado          public.estado_webhook not null default 'pendiente',
  error_mensaje   text,
  procesado_en    timestamptz,
  creado_en       timestamptz not null default now(),
  unique (proveedor, evento_id)
);

create index idx_webhook_eventos_org on public.webhook_eventos (organizacion_id, creado_en desc);

alter table public.webhook_eventos enable row level security;

create policy webhook_eventos_select on public.webhook_eventos
  for select to authenticated
  using (organizacion_id is not null and public.fn_tiene_permiso(organizacion_id, 'configuracion', 'ver'));
create policy webhook_eventos_insert on public.webhook_eventos
  for insert to authenticated with check (false); -- Solo desde Edge Functions (service_role)
create policy webhook_eventos_update on public.webhook_eventos
  for update to authenticated using (false);
create policy webhook_eventos_delete on public.webhook_eventos
  for delete to authenticated using (false);

-- Movimientos bancarios importados (CSV / Norma 43) para conciliación
create table public.movimientos_bancarios (
  id                 text primary key default public.fn_gen_id6(),
  organizacion_id    text not null references public.organizaciones(id) on delete cascade,
  emisor_id          text not null references public.emisores(id),
  cuenta_bancaria_id text not null references public.cuentas_bancarias(id) on delete cascade,
  fecha              date not null,
  concepto           text not null,
  importe            numeric(14,2) not null,
  referencia         text,
  conciliado         boolean not null default false,
  cobro_pago_id      text references public.cobros_pagos(id),
  creado_en          timestamptz not null default now(),
  creado_por         uuid references auth.users(id) default auth.uid()
);

create index idx_mov_banc_cuenta on public.movimientos_bancarios (cuenta_bancaria_id, fecha desc);

alter table public.movimientos_bancarios enable row level security;

create policy mov_banc_select on public.movimientos_bancarios
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy mov_banc_insert on public.movimientos_bancarios
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy mov_banc_update on public.movimientos_bancarios
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar') and public.fn_puede_emisor(emisor_id));
create policy mov_banc_delete on public.movimientos_bancarios
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar') and public.fn_puede_emisor(emisor_id));


-- >>> 20261129000023_23_contabilidad_pgc.sql
-- =============================================================================
-- 23: Contabilidad de partida doble (Plan General Contable español)
-- =============================================================================

create type public.naturaleza_cuenta_pgc as enum (
  'activo',
  'pasivo',
  'patrimonio',
  'gasto',
  'ingreso'
);

create table public.cuentas_contables (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  codigo          text not null,
  nombre          text not null,
  naturaleza      public.naturaleza_cuenta_pgc not null,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz,
  unique (organizacion_id, codigo)
);

create index idx_cuentas_pgc_org on public.cuentas_contables (organizacion_id, codigo);

alter table public.cuentas_contables enable row level security;

create policy cuentas_pgc_select on public.cuentas_contables
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver'));
create policy cuentas_pgc_insert on public.cuentas_contables
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear'));
create policy cuentas_pgc_update on public.cuentas_contables
  for update to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'editar'));
create policy cuentas_pgc_delete on public.cuentas_contables
  for delete to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'borrar'));

create table public.asientos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  emisor_id       text not null references public.emisores(id),
  numero_asiento  integer not null,
  fecha           date not null,
  concepto        text not null,
  origen_tipo     text,
  origen_id       text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid()
);

create unique index idx_asientos_origen_unico
  on public.asientos (organizacion_id, origen_tipo, origen_id)
  where origen_tipo is not null and origen_id is not null;
create index idx_asientos_emisor on public.asientos (organizacion_id, emisor_id, fecha desc);

alter table public.asientos enable row level security;

create policy asientos_select on public.asientos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver') and public.fn_puede_emisor(emisor_id));
create policy asientos_insert on public.asientos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear') and public.fn_puede_emisor(emisor_id));
create policy asientos_update on public.asientos
  for update to authenticated using (false); -- Inmutable una vez contabilizado
create policy asientos_delete on public.asientos
  for delete to authenticated using (false);

create table public.apuntes (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  asiento_id      text not null references public.asientos(id) on delete cascade,
  cuenta_id       text not null references public.cuentas_contables(id),
  descripcion     text,
  debe            numeric(14,2) not null default 0 check (debe >= 0),
  haber           numeric(14,2) not null default 0 check (haber >= 0),
  check ((debe > 0 and haber = 0) or (haber > 0 and debe = 0))
);

create index idx_apuntes_asiento on public.apuntes (asiento_id);
create index idx_apuntes_cuenta on public.apuntes (cuenta_id);

alter table public.apuntes enable row level security;

create policy apuntes_select on public.apuntes
  for select to authenticated using (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'ver'));
create policy apuntes_insert on public.apuntes
  for insert to authenticated with check (public.fn_tiene_permiso(organizacion_id, 'finanzas', 'crear'));
create policy apuntes_update on public.apuntes
  for update to authenticated using (false);
create policy apuntes_delete on public.apuntes
  for delete to authenticated using (false);

-- Constraint trigger diferido: valida SUM(debe) = SUM(haber) al cierre de transacción
create or replace function privado.trg_validar_partida_doble()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_asiento_id text;
  v_debe       numeric(14,2);
  v_haber      numeric(14,2);
begin
  v_asiento_id := coalesce(new.asiento_id, old.asiento_id);
  select coalesce(sum(debe), 0), coalesce(sum(haber), 0)
  into v_debe, v_haber
  from public.apuntes
  where asiento_id = v_asiento_id;

  if v_debe <> v_haber or v_debe <= 0 then
    raise exception 'Asiento % descuadrado (Partida Doble): DEBE=% HABER=%', v_asiento_id, v_debe, v_haber;
  end if;

  return null;
end;
$$;

create constraint trigger trg_apuntes_partida_doble
  after insert or update or delete on public.apuntes
  deferrable initially deferred
  for each row execute function privado.trg_validar_partida_doble();

-- Sembrar plan básico PGC español
create or replace function public.fn_sembrar_pgc(p_organizacion_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.cuentas_contables (organizacion_id, codigo, nombre, naturaleza) values
    (p_organizacion_id, '400',  'Proveedores',                                'pasivo'),
    (p_organizacion_id, '410',  'Acreedores por prestaciones de servicios',   'pasivo'),
    (p_organizacion_id, '430',  'Clientes',                                   'activo'),
    (p_organizacion_id, '472',  'Hacienda Pública, IVA soportado',            'activo'),
    (p_organizacion_id, '473',  'Hacienda Pública, retenciones y pagos cta',  'activo'),
    (p_organizacion_id, '4751', 'Hacienda Pública, acreedora retenciones',    'pasivo'),
    (p_organizacion_id, '477',  'Hacienda Pública, IVA repercutido',          'pasivo'),
    (p_organizacion_id, '570',  'Caja, euros',                                'activo'),
    (p_organizacion_id, '572',  'Bancos e instituciones de crédito',          'activo'),
    (p_organizacion_id, '600',  'Compras de mercaderías',                     'gasto'),
    (p_organizacion_id, '629',  'Otros servicios y gastos',                   'gasto'),
    (p_organizacion_id, '700',  'Ventas de mercaderías',                      'ingreso'),
    (p_organizacion_id, '705',  'Prestaciones de servicios',                  'ingreso')
  on conflict (organizacion_id, codigo) do nothing;
end;
$$;

-- Contabilizar una factura emitida (430 + 473 / 700 + 477)
create or replace function public.fn_contabilizar_factura_venta(p_documento_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc        public.documentos_venta%rowtype;
  v_asiento_id text;
  v_num        integer;
  v_c430       text;
  v_c700       text;
  v_c477       text;
  v_c473       text;
  v_iva_total  numeric(14,2);
begin
  select * into v_doc from public.documentos_venta where id = p_documento_id;
  if not found or v_doc.estado <> 'emitida' then
    raise exception 'Solo se contabilizan facturas emitidas';
  end if;

  if v_doc.total <= 0 then
    return null;
  end if;

  perform public.fn_sembrar_pgc(v_doc.organizacion_id);

  -- Idempotente: si ya existe asiento para esta factura, devolverlo
  select id into v_asiento_id
  from public.asientos
  where organizacion_id = v_doc.organizacion_id
    and origen_tipo = 'factura_venta'
    and origen_id = v_doc.id;
  if found then
    return v_asiento_id;
  end if;

  select id into v_c430 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '430';
  select id into v_c700 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '700';
  select id into v_c477 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '477';
  select id into v_c473 from public.cuentas_contables where organizacion_id = v_doc.organizacion_id and codigo = '473';

  select coalesce(max(numero_asiento), 0) + 1 into v_num
  from public.asientos
  where organizacion_id = v_doc.organizacion_id and emisor_id = v_doc.emisor_id;

  insert into public.asientos (
    organizacion_id, emisor_id, numero_asiento, fecha, concepto, origen_tipo, origen_id, creado_por
  ) values (
    v_doc.organizacion_id, v_doc.emisor_id, v_num, v_doc.fecha_emision,
    'Factura emitida ' || coalesce(v_doc.codigo_formateado, v_doc.id::text),
    'factura_venta', v_doc.id, auth.uid()
  ) returning id into v_asiento_id;

  -- DEBE: 430 Clientes (total) + 473 Retenciones IRPF (si aplica)
  insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
  values (v_doc.organizacion_id, v_asiento_id, v_c430, 'Factura ' || v_doc.codigo_formateado, v_doc.total, 0);

  if v_doc.total_irpf > 0 then
    insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
    values (v_doc.organizacion_id, v_asiento_id, v_c473, 'Retención IRPF ' || v_doc.codigo_formateado, v_doc.total_irpf, 0);
  end if;

  -- HABER: 700 Ventas (base) + 477 IVA repercutido (IVA + Recargo)
  if v_doc.base_imponible > 0 then
    insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
    values (v_doc.organizacion_id, v_asiento_id, v_c700, 'Ventas ' || v_doc.codigo_formateado, 0, v_doc.base_imponible);
  end if;

  v_iva_total := round(v_doc.total_iva + v_doc.total_recargo, 2);
  if v_iva_total > 0 then
    insert into public.apuntes (organizacion_id, asiento_id, cuenta_id, descripcion, debe, haber)
    values (v_doc.organizacion_id, v_asiento_id, v_c477, 'IVA repercutido ' || v_doc.codigo_formateado, 0, v_iva_total);
  end if;

  return v_asiento_id;
end;
$$;

-- Contabilizar en lote las facturas emitidas pendientes del emisor
create or replace function public.fn_generar_asientos_retroactivos(
  p_organizacion_id text,
  p_emisor_id       text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc   record;
  v_count integer := 0;
begin
  if auth.uid() is not null and not (
    public.fn_tiene_permiso(p_organizacion_id, 'finanzas', 'crear')
    and public.fn_puede_emisor(p_emisor_id)
  ) then
    raise exception 'Sin permiso para generar asientos contables';
  end if;

  perform public.fn_sembrar_pgc(p_organizacion_id);

  for v_doc in
    select d.id
    from public.documentos_venta d
    where d.organizacion_id = p_organizacion_id
      and d.emisor_id = p_emisor_id
      and d.estado = 'emitida'
      and d.total > 0
      and d.eliminado_en is null
      and not exists (
        select 1 from public.asientos a
        where a.organizacion_id = p_organizacion_id
          and a.origen_tipo = 'factura_venta'
          and a.origen_id = d.id
      )
    order by d.fecha_emision asc, d.creado_en asc
  loop
    perform public.fn_contabilizar_factura_venta(v_doc.id);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;


-- >>> 20261129000024_24_fix_rls_emisores_insert_returning.sql
-- =============================================================================
-- 24: Fix RLS en emisores durante INSERT ... RETURNING *
-- Motivo: fn_puede_emisor (STABLE) consultaba public.emisores, por lo que en el
-- snapshot de INSERT ... RETURNING * no veía la fila recién insertada.
-- =============================================================================

create or replace function public.fn_puede_emisor_org(p_org text, p_emisor text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.miembros m
    where m.organizacion_id = p_org
      and m.usuario_id = (select auth.uid())
      and m.estado = 'activo'
      and m.eliminado_en is null
      and (
        m.acceso_todos_emisores = true
        or exists (
          select 1
          from public.miembros_emisores me
          where me.miembro_id = m.id
            and me.emisor_id = p_emisor
        )
      )
  );
$$;

drop policy if exists emisores_select on public.emisores;
create policy emisores_select on public.emisores
  for select to authenticated
  using (
    public.fn_es_miembro(organizacion_id)
    and (
      public.fn_puede_emisor_org(organizacion_id, id)
      or public.fn_tiene_permiso(organizacion_id, 'configuracion', 'crear')
    )
  );


-- >>> 20261130000025_25_clientes_sector.sql
-- =============================================================================
-- 25: Sector de actividad en clientes
-- =============================================================================

create type public.sector_cliente as enum (
  'instalador_clima',
  'instalador_electrico',
  'distribuidor',
  'reformista',
  'particular',
  'fontanero',
  'integrador',
  'arquitecto',
  'ingeniero'
);

alter table public.clientes
  add column if not exists sector public.sector_cliente;

create index if not exists idx_clientes_sector
  on public.clientes (organizacion_id, sector);


-- >>> 20261130000026_26_articulos_imagen.sql
-- =============================================================================
-- 26: Imagen de producto alojada en Supabase Storage (<org_id>/products_images/)
-- =============================================================================

alter table public.articulos
  add column if not exists imagen_path text;

-- =============================================================================
-- 27: Bucket products_images en Supabase Storage con aislamiento por organizacion_id
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('products_images', 'products_images', false)
on conflict (id) do nothing;

drop policy if exists storage_products_images_select on storage.objects;
create policy storage_products_images_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

drop policy if exists storage_products_images_insert on storage.objects;
create policy storage_products_images_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

drop policy if exists storage_products_images_update on storage.objects;
create policy storage_products_images_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_es_miembro(((storage.foldername(name))[1]))
  );

drop policy if exists storage_products_images_delete on storage.objects;
create policy storage_products_images_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'products_images'
    and (storage.foldername(name))[1] ~ '^[A-Za-z0-9]{6}$'
    and public.fn_tiene_permiso(((storage.foldername(name))[1]), 'catalogo', 'editar')
  );

-- =============================================================================
-- 28: Numeración correlativa YYYY-01000 (Año + '-' + 5 dígitos desde 01000)
-- =============================================================================

alter table public.series_numeracion
  alter column siguiente_numero set default 1000,
  alter column digitos set default 5;

update public.series_numeracion
set
  prefijo = ejercicio::text || '-',
  digitos = 5,
  siguiente_numero = greatest(siguiente_numero, 1000),
  actualizado_en = now()
where eliminado_en is null;

create or replace function public.fn_reservar_numero(p_serie_id text)
returns table (numero integer, codigo_formateado text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_serie public.series_numeracion%rowtype;
  v_num   integer;
begin
  select * into v_serie
  from public.series_numeracion
  where id = p_serie_id
    and eliminado_en is null
  for update;

  if not found then
    raise exception 'Serie de numeración no encontrada: %', p_serie_id;
  end if;

  if not v_serie.activa then
    raise exception 'La serie % está inactiva', v_serie.codigo;
  end if;

  if auth.uid() is not null then
    if not (public.fn_es_miembro(v_serie.organizacion_id) and public.fn_puede_emisor(v_serie.emisor_id)) then
      raise exception 'Sin permiso sobre la serie %', p_serie_id;
    end if;
  end if;

  v_num := greatest(v_serie.siguiente_numero, 1000);

  update public.series_numeracion
  set siguiente_numero = v_num + 1,
      actualizado_en = now()
  where id = p_serie_id;

  numero := v_num;
  codigo_formateado := v_serie.ejercicio::text || '-' || lpad(v_num::text, greatest(v_serie.digitos, 5), '0');
  return next;
end;
$$;

-- =============================================================================
-- 29: Cláusulas legales por tipo de documento en emisores
-- =============================================================================

alter table public.emisores
  add column if not exists clausulas_documentos jsonb not null default '{}'::jsonb;

-- =============================================================================
-- 30: Campo Referencia Proveedor en artículos del catálogo
-- =============================================================================

alter table public.articulos
  add column if not exists referencia_proveedor text;

create index if not exists idx_articulos_ref_proveedor
  on public.articulos (organizacion_id, referencia_proveedor);

-- =============================================================================
-- 31: Campo uso_comercial (compra | venta | ambos) en artículos del catálogo
-- =============================================================================

alter table public.articulos
  add column if not exists uso_comercial text not null default 'ambos'
  check (uso_comercial in ('compra', 'venta', 'ambos'));

-- =============================================================================
-- 32: Logística en artículos (largo, ancho, alto, peso) y Datos de compra en articulos_proveedores
-- =============================================================================

alter table public.articulos
  add column if not exists largo_cm numeric(10,2) check (largo_cm is null or largo_cm >= 0),
  add column if not exists ancho_cm numeric(10,2) check (ancho_cm is null or ancho_cm >= 0),
  add column if not exists alto_cm  numeric(10,2) check (alto_cm is null or alto_cm >= 0),
  add column if not exists peso_kg  numeric(10,3) check (peso_kg is null or peso_kg >= 0);

alter table public.articulos_proveedores
  add column if not exists coste_envio   numeric(14,4) not null default 0 check (coste_envio >= 0),
  add column if not exists enlace        text,
  add column if not exists observaciones text;

-- =============================================================================
-- 33: Campos provincia, pais y web en proveedores
-- =============================================================================

alter table public.proveedores
  add column if not exists provincia text,
  add column if not exists pais      text not null default 'ES',
  add column if not exists web       text;

-- =============================================================================
-- 34: Ficha completa de proveedores (dirección, condiciones fiscales, tipos de pago y contactos)
-- =============================================================================

alter table public.proveedores
  add column if not exists direccion            text,
  add column if not exists codigo_postal        text,
  add column if not exists ciudad               text,
  add column if not exists regimen_fiscal       text not null default 'iva_general',
  add column if not exists descuento_pct        numeric(5,2) not null default 0 check (descuento_pct between 0 and 100),
  add column if not exists aplica_irpf          boolean not null default false,
  add column if not exists irpf_pct             numeric(5,2) not null default 0 check (irpf_pct between 0 and 100),
  add column if not exists iban                 text,
  add column if not exists tipos_pago_aceptados text[] not null default '{}'::text[];

create table if not exists public.proveedores_contactos (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  proveedor_id    text not null references public.proveedores(id) on delete cascade,
  nombre          text not null,
  cargo           text,
  email           text,
  telefono        text,
  es_principal    boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

create index if not exists idx_proveedores_contactos_org on public.proveedores_contactos (organizacion_id);
create index if not exists idx_proveedores_contactos_prov on public.proveedores_contactos (proveedor_id);

drop trigger if exists trg_proveedores_contactos_actualizado on public.proveedores_contactos;
create trigger trg_proveedores_contactos_actualizado
  before update on public.proveedores_contactos
  for each row execute function public.fn_set_actualizado_en();

alter table public.proveedores_contactos enable row level security;

drop policy if exists prov_contactos_select on public.proveedores_contactos;
create policy prov_contactos_select on public.proveedores_contactos
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'ver'));

drop policy if exists prov_contactos_insert on public.proveedores_contactos;
create policy prov_contactos_insert on public.proveedores_contactos
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar'));

drop policy if exists prov_contactos_update on public.proveedores_contactos;
create policy prov_contactos_update on public.proveedores_contactos
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar'));

drop policy if exists prov_contactos_delete on public.proveedores_contactos;
create policy prov_contactos_delete on public.proveedores_contactos
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'compras', 'editar'));

-- =============================================================================
-- 35: Referencia libre en líneas de documentos de venta (presupuestos, pedidos, albaranes, facturas)
-- =============================================================================

alter table public.documento_lineas
  add column if not exists referencia text;
