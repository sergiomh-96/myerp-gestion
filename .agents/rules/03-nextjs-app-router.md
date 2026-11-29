# Reglas de Arquitectura Next.js (App Router) y TypeScript

1. **Organización por Módulos:**
   - El código de negocio vive en `src/modules/<modulo>/{actions,queries,schemas,components}`.
   - Las utilidades técnicas compartidas viven en `src/lib/` y los componentes genéricos en `src/components/`.

2. **Server Components por Defecto:**
   - Todas las páginas, layouts y vistas de listado se implementan como React Server Components (RSC) obteniendo los datos directamente en el servidor.
   - Utilizar `'use client'` únicamente en los componentes hoja que requieran interactividad (formularios, modales, `Sheet`, tablas interactivas).

3. **Mutaciones Estandarizadas vía Server Actions + Zod:**
   - Toda escritura originada en la interfaz pasa por Server Actions ubicadas en `src/modules/<modulo>/actions/`.
   - Validar siempre los datos de entrada con esquemas `Zod` (en `src/modules/<modulo>/schemas/`) antes de interactuar con Supabase.
   - Contrato tipado uniforme:
     `ActionResult<T> = { success: true; data: T } | { success: false; error: string; fieldErrors?: Record<string, string[]> }`
   - Invalidar la caché correspondiente con `revalidatePath` tras cada mutación exitosa.

4. **Estado de Listados y Filtros en la URL:**
   - Paginación, ordenación, búsqueda y filtros de tablas deben gestionarse mediante `searchParams` de la URL y no mediante `useState` local.

5. **Tipado Estricto:**
   - Prohibido el uso de `any` o aserciones inseguras (`as unknown as ...`). Todos los tipos de base de datos derivan de `src/types/database.types.ts`.
