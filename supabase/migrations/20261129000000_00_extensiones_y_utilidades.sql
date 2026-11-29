-- =============================================================================
-- 00: Extensiones, esquema privado y utilidades comunes
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;

-- Trigger genérico para actualizar actualizado_en
create or replace function public.fn_set_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

-- Trigger genérico para rellenar creado_por si viene nulo
create or replace function public.fn_set_creado_por()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.creado_por is null then
    new.creado_por = auth.uid();
  end if;
  return new;
end;
$$;
