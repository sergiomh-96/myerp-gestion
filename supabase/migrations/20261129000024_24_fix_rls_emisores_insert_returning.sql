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
