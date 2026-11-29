---
name: supabase-schema-sync
description: Crea o modifica tablas, índices, políticas RLS, triggers o funciones RPC en PostgreSQL, añade tests pgTAP y sincroniza los tipos TypeScript y esquemas Zod.
---

# Procedimiento de Sincronización de Esquema Supabase

Cuando se requiera crear o modificar la estructura de la base de datos:

1. **Migración SQL Idempotente:**
   - Crea un archivo en `supabase/migrations/` con prefijo de timestamp (`YYYYMMDDHHMMSS_descripcion.sql`).
   - Incluye las columnas obligatorias en toda tabla de negocio:
     - `id uuid primary key default gen_random_uuid()`
     - `organizacion_id uuid not null references public.organizaciones(id) on delete cascade`
     - `creado_en timestamptz not null default now()`
     - `actualizado_en timestamptz not null default now()`
     - `creado_por uuid references auth.users(id) default auth.uid()`
     - `eliminado_en timestamptz`
   - Si la tabla pertenece a un emisor, incluye `emisor_id uuid not null references public.emisores(id)`.

2. **Índices y Rendimiento:**
   - Crea índices explícitos sobre `organizacion_id`, `emisor_id` (si aplica), todas las claves foráneas (`*_id`) y columnas de filtrado frecuente (`estado`, `fecha_emision`, `nif`).

3. **Seguridad RLS y Triggers:**
   - Habilita `ALTER TABLE public.<tabla> ENABLE ROW LEVEL SECURITY;`.
   - Define políticas explícitas para `SELECT`, `INSERT`, `UPDATE` y `DELETE` usando `public.fn_es_miembro`, `public.fn_tiene_permiso` y (si aplica) `public.fn_puede_emisor`.
   - Asocia `trg_<tabla>_actualizado` (`fn_set_actualizado_en`) y `trg_<tabla>_auditoria` (`privado.trg_auditoria`).

4. **Tests pgTAP:**
   - Añade o actualiza los tests en `supabase/tests/` probando acceso permitido y denegado (otra organización, emisor no autorizado, rol sin permiso).
   - Ejecuta `npm run db:reset` y `npm run db:test`.

5. **Sincronización de Tipos y Validaciones:**
   - Regenera `src/types/database.types.ts` ejecutando `npm run db:types`.
   - Actualiza o crea los esquemas `Zod` correspondientes en `src/modules/<modulo>/schemas/`.
