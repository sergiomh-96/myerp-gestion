-- =============================================================================
-- 36: Tabla de Leads (respaldo de Google Sheets / Meta Ads / TikTok) y Realtime
-- =============================================================================

do $$
begin
  create type public.estado_lead as enum (
    'nuevo',
    'contactado',
    'cualificado',
    'convertido',
    'descartado'
  );
exception
  when duplicate_object then null;
end $$;

-- Añadir proveedor google_sheets a integraciones_config (si el enum existe)
do $$
begin
  alter type public.proveedor_integracion add value if not exists 'google_sheets';
exception
  when undefined_object then null;
end $$;

create table if not exists public.leads (
  id              text primary key default public.fn_gen_id6(),
  organizacion_id text not null references public.organizaciones(id) on delete cascade,
  external_id     text,
  first_name      text,
  last_name       text,
  email           text,
  phone_number    text,
  city            text,
  country         text,
  post_code       text,
  platform        text,
  campaign_id     text,
  campaign_name   text,
  adset_id        text,
  adset_name      text,
  ad_id           text,
  ad_name         text,
  form_id         text,
  form_name       text,
  is_organic      boolean not null default false,
  created_time    timestamptz,
  lead_status     text,
  priority        text,
  datos_extra     jsonb not null default '{}'::jsonb,
  estado          public.estado_lead not null default 'nuevo',
  cliente_id      text references public.clientes(id) on delete set null,
  convertido_en   timestamptz,
  notas           text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  creado_por      uuid references auth.users(id) default auth.uid(),
  eliminado_en    timestamptz
);

-- Idempotencia para sincronización desde Google Sheets / webhooks
create unique index if not exists idx_leads_org_external_id
  on public.leads (organizacion_id, external_id)
  where external_id is not null;

create index if not exists idx_leads_organizacion
  on public.leads (organizacion_id);

create index if not exists idx_leads_estado
  on public.leads (organizacion_id, estado);

create index if not exists idx_leads_platform
  on public.leads (organizacion_id, platform);

create index if not exists idx_leads_created_time
  on public.leads (organizacion_id, created_time desc nulls last, creado_en desc);

create index if not exists idx_leads_cliente
  on public.leads (cliente_id);

drop trigger if exists trg_leads_actualizado on public.leads;
create trigger trg_leads_actualizado
  before update on public.leads
  for each row execute function public.fn_set_actualizado_en();

drop trigger if exists trg_leads_auditoria on public.leads;
create trigger trg_leads_auditoria
  after insert or update or delete on public.leads
  for each row execute function privado.trg_auditoria();

alter table public.leads enable row level security;

drop policy if exists leads_select on public.leads;
create policy leads_select on public.leads
  for select to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'ver'));

drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads
  for insert to authenticated
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'crear'));

drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads
  for update to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'))
  with check (public.fn_tiene_permiso(organizacion_id, 'clientes', 'editar'));

drop policy if exists leads_delete on public.leads;
create policy leads_delete on public.leads
  for delete to authenticated
  using (public.fn_tiene_permiso(organizacion_id, 'clientes', 'borrar'));

-- Habilitar Supabase Realtime para recibir nuevos leads al instante en la UI
do $$
begin
  alter publication supabase_realtime add table public.leads;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
