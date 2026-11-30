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
