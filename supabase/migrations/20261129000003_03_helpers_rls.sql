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
