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
