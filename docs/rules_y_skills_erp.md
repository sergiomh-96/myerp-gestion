# Arquitectura de Agentes, Rules y Skills — ERP (Next.js + TypeScript + Supabase)

## Contexto del Proyecto
Desarrollo desde cero de un software **ERP online (tipo Holded)** orientado al mercado español, construido sobre el siguiente stack tecnológico:
- **Frontend & Backend:** Next.js (App Router) + TypeScript (Strict Mode) + Tailwind CSS + `shadcn/ui` + `TanStack Table` + `React Hook Form` + `Zod`.
- **Base de datos & Infraestructura:** Supabase (PostgreSQL, Auth, Storage, Edge Functions).
- **Requisitos de negocio y cumplimiento:** Arquitectura multi-empresa (`organization_id`), integridad financiera estricta, inmutabilidad de facturas emitidas (normativa española / Verifactu) y contabilidad de partida doble adaptada al Plan General Contable (PGC).

---

## Instrucciones de Ejecución para el Agente
Por favor, inicializa y configura la estructura de gobernanza del proyecto creando:
1. Los archivos de reglas permanentes dentro de `.antigravity/rules/`.
2. Las carpetas y archivos `SKILL.md` dentro de `.antigravity/skills/`.
3. La estructura base de directorios en `supabase/` y `src/`.

---

## 1. Estructura de Directorios del Repositorio

~~~~text
├── .antigravity/
│   ├── rules/
│   │   ├── 01-supabase-security.md
│   │   ├── 02-financial-integrity.md
│   │   ├── 03-nextjs-app-router.md
│   │   └── 04-erp-ui-standards.md
│   └── skills/
│       ├── supabase-schema-sync/
│       │   └── SKILL.md
│       ├── erp-billing-document/
│       │   └── SKILL.md
│       ├── erp-crud-vertical-slice/
│       │   └── SKILL.md
│       ├── accounting-pgc-engine/
│       │   └── SKILL.md
│       └── edge-webhook-sync/
│           └── SKILL.md
├── supabase/
│   ├── migrations/
│   └── functions/
└── src/
    ├── app/
    │   └── (dashboard)/       # Módulos: ventas, compras, inventario, contabilidad, tesoreria
    ├── actions/               # Server Actions agrupadas por dominio
    ├── components/
    │   └── ui/                # Componentes base shadcn/ui y tablas ERP
    ├── lib/
    │   ├── supabase/          # client.ts, server.ts, middleware.ts
    │   └── math/              # Helpers de cálculo fiscal y redondeo decimal
    └── types/                 # database.types.ts + esquemas Zod
~~~~

---

## 2. Rules Permanentes (`.antigravity/rules/`)

Estas reglas son invariantes obligatorias que todos los agentes y subagentes deben respetar en cada tarea.

### Archivo: `.antigravity/rules/01-supabase-security.md`
~~~~markdown
# Reglas de Seguridad y Multi-tenancy en Supabase

1. **Aislamiento Multi-empresa desde el día 1:**
   - Toda tabla de negocio debe incluir obligatoriamente la columna `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`.
   - Toda consulta y mutación debe estar acotada a la organización activa del usuario autenticado.

2. **Row Level Security (RLS) Obligatorio:**
   - Ninguna migración SQL puede aprobarse sin `ALTER TABLE <tabla> ENABLE ROW LEVEL SECURITY;`.
   - Toda tabla debe definir políticas explícitas para `SELECT`, `INSERT`, `UPDATE` y `DELETE` verificando la pertenencia del usuario (`auth.uid()`) a la organización correspondiente.

3. **Frontera Cliente / Servidor:**
   - Utilizar exclusivamente `@supabase/ssr` con clientes separados (`createBrowserClient` para Client Components y `createServerClient` para Server Components, Server Actions y Route Handlers).
   - **Prohibido** importar, referenciar o exponer `SUPABASE_SERVICE_ROLE_KEY` en el cliente o en código accesible desde el navegador. Su uso queda restringido exclusivamente a Edge Functions o procesos internos de servidor auditados.
~~~~

### Archivo: `.antigravity/rules/02-financial-integrity.md`
~~~~markdown
# Reglas de Integridad Financiera y Cumplimiento Fiscal

1. **Cero Aritmética en Coma Flotante (`float`):**
   - Prohibido realizar cálculos monetarios, de impuestos o de stock utilizando el tipo `number` nativo de JavaScript con operaciones aritméticas directas (`+`, `-`, `*`, `/`).
   - En PostgreSQL, utilizar `NUMERIC(14,4)` para precios unitarios/costes y `NUMERIC(14,2)` para importes totales e impuestos.
   - En TypeScript, utilizar `decimal.js` (o aritmética exacta en céntimos enteros) para todo cálculo financiero antes de persistir o renderizar.

2. **Inmutabilidad de Documentos Emitidos (Normativa Española / Verifactu):**
   - Los documentos en estado `borrador` pueden editarse o eliminarse libremente.
   - Una vez que una factura pasa a estado `emitida`, **queda estrictamente prohibido modificar o eliminar** sus líneas, importes, fecha o datos fiscales (tanto a nivel de aplicación como mediante triggers en PostgreSQL).
   - Cualquier rectificación o anulación de una factura emitida debe realizarse generando una **factura rectificativa** vinculada a la original.
   - Las series de facturación deben mantener numeración correlativa sin saltos y almacenar el hash encadenado del registro para trazabilidad fiscal.

3. **Transacciones Atómicas en Operaciones Compuestas:**
   - Toda operación de negocio que afecte a múltiples entidades (por ejemplo: emitir factura + descontar stock + generar vencimiento en tesorería + crear asiento contable) debe ejecutarse de forma atómica dentro de una función RPC de PostgreSQL (`BEGIN ... COMMIT`), nunca mediante llamadas secuenciales independientes desde Next.js.
~~~~

### Archivo: `.antigravity/rules/03-nextjs-app-router.md`
~~~~markdown
# Reglas de Arquitectura Next.js (App Router) y TypeScript

1. **Server Components por Defecto:**
   - Todas las páginas, layouts y vistas de listado deben implementarse como React Server Components (RSC) obteniendo los datos directamente en el servidor.
   - Utilizar `'use client'` únicamente en los componentes hoja que requieran interactividad (formularios, modales, selectores de fecha, filtros interactivos).

2. **Mutaciones Estandarizadas vía Server Actions + Zod:**
   - Toda operación de escritura originada en la interfaz debe pasar por Server Actions ubicadas en `src/actions/<dominio>.ts`.
   - Validar siempre los datos de entrada con esquemas `Zod` antes de interactuar con Supabase.
   - Todas las Server Actions deben devolver un contrato tipado uniforme:
     `{ success: boolean; data?: T; error?: string }`
   - Invalidar la caché correspondiente mediante `revalidatePath` tras cada mutación exitosa.

3. **Estado de Listados y Filtros en la URL:**
   - La paginación, ordenación, búsqueda y filtros de tablas (facturas, clientes, productos, gastos) deben gestionarse mediante `searchParams` de la URL y no mediante `useState` local, garantizando navegación coherente y enlaces compartibles.

4. **Tipado Estricto:**
   - Prohibido el uso de `any` o aserciones de tipo inseguras (`as unknown as ...`). Todos los tipos de base de datos deben derivarse de `src/types/database.types.ts`.
~~~~

### Archivo: `.antigravity/rules/04-erp-ui-standards.md`
~~~~markdown
# Estándares de Interfaz de Usuario (UI/UX tipo Holded)

1. **Alineación Tipográfica Numérica:**
   - Aplicar obligatoriamente la clase `tabular-nums` de Tailwind CSS en todas las columnas, celdas, KPIs y resúmenes que muestren importes monetarios, porcentajes de impuestos, cantidades o totales.

2. **Patrones de Navegación y Formularios:**
   - Estandarizar componentes sobre `shadcn/ui`, `TanStack Table` y `React Hook Form`.
   - **Entidades ligeras** (crear/editar contacto, categoría, cuenta bancaria o almacén): implementar en paneles laterales deslizables (`Sheet`) para no perder el contexto de trabajo.
   - **Documentos complejos** (presupuestos, pedidos, albaranes, facturas y asientos contables): implementar en vistas dedicadas de pantalla completa con edición rápida de líneas y vista previa en tiempo real.

3. **Estados Visuales Claros:**
   - Todo documento y vencimiento debe mostrar su estado mediante `Badge` semánticos consistentes (`borrador`, `emitida`, `pagada`, `parcial`, `vencida`, `rectificada`).
~~~~

---

## 3. Skills Especializadas (`.antigravity/skills/`)

### Skill 1: `.antigravity/skills/supabase-schema-sync/SKILL.md`
~~~~markdown
---
name: supabase-schema-sync
description: Crea o modifica tablas, índices, políticas RLS, triggers o funciones RPC en PostgreSQL y sincroniza los tipos TypeScript y esquemas Zod.
---

# Procedimiento de Sincronización de Esquema Supabase

Cuando se requiera crear o modificar la estructura de la base de datos:

1. **Migración SQL Idempotente:**
   - Crea un nuevo archivo en `supabase/migrations/` con prefijo de timestamp (`YYYYMMDDHHMMSS_descripcion.sql`).
   - Asegúrate de incluir `organization_id UUID NOT NULL REFERENCES organizations(id)` en toda tabla de negocio, además de `created_at` y `updated_at`.

2. **Índices y Rendimiento:**
   - Crea índices explícitos sobre `organization_id`, todas las claves foráneas (`*_id`) y columnas de búsqueda o filtrado frecuente (ej. `status`, `issue_date`, `tax_id`).

3. **Seguridad RLS y Triggers:**
   - Habilita `ROW LEVEL SECURITY` en cada tabla nueva.
   - Define las políticas RLS de aislamiento por organización.
   - Asocia el trigger de actualización automática de `updated_at`.

4. **Sincronización de Tipos y Validaciones:**
   - Regenera los tipos en `src/types/database.types.ts` mediante el CLI de Supabase (`supabase gen types typescript`).
   - Actualiza o crea los esquemas de validación `Zod` correspondientes en `src/types/`.
~~~~

### Skill 2: `.antigravity/skills/erp-billing-document/SKILL.md`
~~~~markdown
---
name: erp-billing-document
description: Implementa el ciclo completo de documentos comerciales (presupuestos, pedidos, albaranes y facturas), cálculo fiscal y generación de PDFs.
---

# Procedimiento para Documentos Comerciales y Facturación

Al desarrollar o ampliar módulos de ventas o compras:

1. **Motor de Cálculo de Líneas:**
   - Utiliza `decimal.js` para calcular por cada línea: subtotal bruto, descuento aplicado, base imponible, cuota de IVA (21%, 10%, 4%, 0% / exento) y retención IRPF cuando aplique.
   - Agrega los totales del documento desglosados por tipo impositivo.

2. **Conversión Encadenada de Documentos:**
   - Implementa la trazabilidad entre estados documentales: `Presupuesto -> Pedido -> Albarán -> Factura`.
   - Al convertir un documento en otro, copia las líneas preservando precios históricos y vincula el `parent_document_id`.

3. **Emisión Atómica y Numeración:**
   - Implementa la emisión definitiva mediante una función RPC en PostgreSQL que asigne el número correlativo de la serie fiscal correspondiente, bloquee la edición futura del registro y genere los vencimientos de cobro/pago.

4. **Generación y Almacenamiento de PDF:**
   - Renderiza el documento corporativo con `@react-pdf/renderer`.
   - Sube el PDF resultante a un bucket privado de Supabase Storage estructurado por `organization_id/year/document_id.pdf` y sirve el acceso mediante URLs firmadas temporales.
~~~~

### Skill 3: `.antigravity/skills/erp-crud-vertical-slice/SKILL.md`
~~~~markdown
---
name: erp-crud-vertical-slice
description: Genera de extremo a extremo un módulo maestro completo (Clientes, Proveedores, Productos, Almacenes o Gastos).
---

# Procedimiento Vertical Slice para Maestros ERP

Cuando se solicite crear un nuevo maestro de datos, construye las siguientes 4 capas completas:

1. **Esquema y Validación:**
   - Define el esquema `Zod` de creación y edición en `src/types/<entidad>.ts`.

2. **Server Actions (`src/actions/<entidad>.ts`):**
   - Implementa `get<Entidad>List(params)`, `get<Entidad>ById(id)`, `create<Entidad>(data)`, `update<Entidad>(id, data)` y `archive<Entidad>(id)` (borrado lógico mediante `archived_at` cuando existan relaciones históricas).

3. **Vista de Listado (`src/app/(dashboard)/<modulo>/page.tsx`):**
   - Implementa la página como Server Component leyendo `searchParams` (`page`, `q`, `status`, `sort`).
   - Renderiza una tabla con `TanStack Table` con búsqueda con debounce, filtros por estado, paginación en URL y acciones rápidas por fila.

4. **Formulario en Panel Lateral (`Sheet`):**
   - Crea el componente cliente con `React Hook Form` + `zodResolver` para alta y edición rápida, mostrando feedback inmediato mediante notificaciones toast y revalidando la ruta al guardar.
~~~~

### Skill 4: `.antigravity/skills/accounting-pgc-engine/SKILL.md`
~~~~markdown
---
name: accounting-pgc-engine
description: Traduce eventos operativos del ERP en asientos contables automáticos de partida doble según el Plan General Contable (PGC) español.
---

# Motor de Contabilidad Automática (PGC Español)

Al implementar automatizaciones contables o conciliación bancaria:

1. **Principio de Partida Doble:**
   - Todo asiento contable (`journal_entries`) compuesto por apuntes (`journal_lines`) debe validar estrictamente que `SUM(debit) === SUM(credit)` usando aritmética decimal exacta antes de confirmar la transacción.

2. **Mapeo Estándar de Cuentas PGC:**
   - **Facturas emitidas (Ventas):** Cargo a `430` (Clientes) por el total; Abono a `700`/`705` (Ventas / Prestación de servicios) por la base imponible; Abono a `477` (Hacienda Pública, IVA repercutido) por la cuota de IVA.
   - **Facturas recibidas (Compras/Gastos):** Cargo a `600`/`62x` (Compras / Servicios exteriores) por la base imponible; Cargo a `472` (Hacienda Pública, IVA soportado) por el IVA deducible; Abono a `400`/`410` (Proveedores / Acreedores) por el total.
   - **Cobros y Pagos:** Contrapartida contra cuentas de tesorería `572` (Bancos) o `570` (Caja).

3. **Trazabilidad:**
   - Vincula cada asiento con su documento origen (`source_type` y `source_id`) para permitir navegar desde el libro diario hasta la factura o movimiento bancario que lo generó.
~~~~

### Skill 5: `.antigravity/skills/edge-webhook-sync/SKILL.md`
~~~~markdown
---
name: edge-webhook-sync
description: Crea Supabase Edge Functions seguras e idempotentes para integrar pasarelas de pago, banca abierta o canales externos.
---

# Procedimiento para Integraciones y Webhooks Externos

Al conectar servicios externos mediante `supabase/functions/`:

1. **Verificación Criptográfica:**
   - Verifica siempre la firma de autenticidad de la petición entrante (cabeceras HMAC / firma del proveedor) antes de procesar el payload. Rechaza con HTTP `401` cualquier firma inválida.

2. **Idempotencia Garantizada:**
   - Registra el `event_id` único del proveedor en una tabla `webhook_events` con restricción `UNIQUE(provider, event_id)`.
   - Si el evento ya fue procesado con éxito, devuelve HTTP `200` inmediatamente sin duplicar cobros, facturas ni movimientos.

3. **Tolerancia a Fallos y Auditoría:**
   - Guarda el payload recibido, el estado del procesamiento (`pending`, `processed`, `failed`) y cualquier traza de error para permitir reintentos seguros.
~~~~