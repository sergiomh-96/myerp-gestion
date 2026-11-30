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
