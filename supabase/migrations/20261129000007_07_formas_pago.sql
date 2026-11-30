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
