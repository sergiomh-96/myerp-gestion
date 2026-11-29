# Reglas de Seguridad y Multi-tenancy en Supabase

1. **Aislamiento Multi-empresa desde el día 1:**
   - Toda tabla de negocio debe incluir obligatoriamente `organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE`.
   - Toda consulta y mutación debe estar acotada a la organización activa del usuario autenticado.
   - Las tablas ligadas a entidad fiscal (documentos, series, cobros, pagos, libros de IVA) llevan además `emisor_id uuid NOT NULL REFERENCES public.emisores(id)` y sus políticas RLS deben comprobar `public.fn_puede_emisor(emisor_id)`.

2. **Row Level Security (RLS) Obligatorio:**
   - Ninguna migración SQL puede aprobarse sin `ALTER TABLE <tabla> ENABLE ROW LEVEL SECURITY;`.
   - Toda tabla debe definir políticas explícitas para `SELECT`, `INSERT`, `UPDATE` y `DELETE` verificando la pertenencia del usuario (`(select auth.uid())`) mediante los helpers `fn_es_miembro`, `fn_tiene_permiso` y `fn_puede_emisor`.
   - Los datos restringidos a ciertos roles (por ejemplo costes de compra) deben vivir en tablas separadas con su propia política RLS, nunca depender solo de ocultarlos en la UI.

3. **Permisos en Servidor:**
   - Además de RLS, toda Server Action y Route Handler debe validar permisos módulo × acción con `requirePermission(modulo, accion)`.

4. **Frontera Cliente / Servidor:**
   - Utilizar exclusivamente `@supabase/ssr` con clientes separados (`createBrowserClient` en `src/lib/supabase/client.ts` y `createServerClient` en `src/lib/supabase/server.ts`).
   - **Prohibido** importar, referenciar o exponer `SUPABASE_SERVICE_ROLE_KEY` o `src/lib/supabase/admin.ts` en componentes cliente o código accesible desde el navegador.
