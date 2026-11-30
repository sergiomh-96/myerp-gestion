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
