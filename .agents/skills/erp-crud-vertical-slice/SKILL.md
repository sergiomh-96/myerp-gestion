---
name: erp-crud-vertical-slice
description: Genera de extremo a extremo un módulo maestro completo (Clientes, Proveedores, Artículos, Emisores, Almacenes o Gastos) siguiendo la arquitectura por módulos.
---

# Procedimiento Vertical Slice para Maestros ERP

Cuando se solicite crear un nuevo maestro de datos en `src/modules/<modulo>/`, construye las 4 capas completas:

1. **Esquemas y Validación (`src/modules/<modulo>/schemas/`):**
   - Define los esquemas `Zod` de creación, edición y filtros de búsqueda.
   - Usa helpers compartidos (`src/lib/validation/nif.ts`, `iban.ts`, `src/lib/math/money.ts`).

2. **Queries y Server Actions (`src/modules/<modulo>/queries/` y `actions/`):**
   - Queries de lectura para RSC: `listar<Entidad>(params)` y `obtener<Entidad>(id)`.
   - Server Actions envueltas con `createAction()` y `requirePermission(modulo, accion)`:
     `crear<Entidad>`, `actualizar<Entidad>` y `archivar<Entidad>` (borrado lógico con `eliminado_en`).
   - Revalida la ruta correspondiente con `revalidatePath`.

3. **Vista de Listado (`src/app/(app)/<ruta>/page.tsx`):**
   - Implementa la página como Server Component leyendo `searchParams` (`page`, `q`, `estado`, `sort`).
   - Renderiza el componente `DataTable` con máximo 6 columnas por defecto, selector de columnas, paginación en URL, vista en tarjetas para móvil, `StatusBadge` y `EmptyState`.

4. **Formulario en Panel Lateral (`src/modules/<modulo>/components/`):**
   - Crea el formulario cliente con `FormSheet` (`Sheet` + `React Hook Form` + `zodResolver`), campos avanzados en bloque plegable "Más opciones", feedback con `sonner` toast y `tabular-nums` en campos numéricos.
