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
