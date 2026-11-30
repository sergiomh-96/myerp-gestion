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
