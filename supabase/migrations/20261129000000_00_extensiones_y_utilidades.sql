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

-- Generador de identificadores alfanuméricos cortos de 6 caracteres (sin 0/O/1/I)
create or replace function public.fn_gen_id6()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(6);
  v_out   text := '';
  i       integer;
begin
  for i in 0..5 loop
    v_out := v_out || substr(v_chars, (get_byte(v_bytes, i) % length(v_chars)) + 1, 1);
  end loop;
  return v_out;
end;
$$;
