# Convenciones de Dominio y Nomenclatura

1. **Idioma:**
   - Dominio de negocio en **español** (`snake_case` en PostgreSQL, tablas en plural): `organizaciones`, `emisores`, `clientes`, `documentos_venta`, `documento_lineas`, `movimientos_stock`.
   - Infraestructura técnica y utilidades en **inglés** (`camelCase` / `PascalCase` en TypeScript): `DataTable`, `FormSheet`, `useDebounce`, `ActionResult`, `createAction`.

2. **Columnas Comunes en PostgreSQL:**
   - `id uuid primary key default gen_random_uuid()`
   - `organizacion_id uuid not null references public.organizaciones(id) on delete cascade`
   - `creado_en timestamptz not null default now()`
   - `actualizado_en timestamptz not null default now()`
   - `creado_por uuid references auth.users(id) default auth.uid()`
   - `eliminado_en timestamptz` (borrado lógico)

3. **Prefijos SQL:**
   - Funciones: `fn_<nombre>` (públicas) o `privado.<nombre>` (internas).
   - Triggers: `trg_<tabla>_<proposito>`.
   - Vistas: `v_<nombre>`.

4. **Enumeraciones vs Catálogos:**
   - Usar `enum` de PostgreSQL para conjuntos estables (estados de documento, régimen de emisor, tipo de documento).
   - Usar tablas de configuración para valores editables por el usuario (impuestos, formas de pago, categorías).

5. **Textos de Interfaz:**
   - Centralizar textos y etiquetas reutilizables en `src/lib/i18n/es.ts` para facilitar internacionalización futura.
