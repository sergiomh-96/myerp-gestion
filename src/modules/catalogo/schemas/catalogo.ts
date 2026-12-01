import { z } from "zod";

export const articuloSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  referencia: z
    .string()
    .trim()
    .min(1, "La referencia es obligatoria")
    .transform((v) => v.toUpperCase()),
  referencia_proveedor: z.string().trim().optional().nullable(),
  nombre: z.string().trim().min(2, "El nombre es obligatorio"),
  descripcion: z.string().trim().optional().nullable(),
  tipo: z.enum(["compraventa", "ensamblado", "componente", "servicio"]).default("compraventa"),
  uso_comercial: z.enum(["compra", "venta", "ambos"]).default("ambos"),
  categoria_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  unidad: z.string().trim().min(1).default("ud"),
  precio_venta: z.coerce.number().min(0, "El precio no puede ser negativo").default(0),
  coste_compra: z.coerce.number().min(0).optional(),
  iva_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  controla_stock: z.boolean().default(true),
  traza: z.enum(["ninguna", "lote", "serie"]).default("ninguna"),
  stock_minimo: z.coerce.number().min(0).default(0),
  largo_cm: z.coerce.number().min(0).optional().nullable(),
  ancho_cm: z.coerce.number().min(0).optional().nullable(),
  alto_cm: z.coerce.number().min(0).optional().nullable(),
  peso_kg: z.coerce.number().min(0).optional().nullable(),
  activo: z.boolean().default(true),
});

export const varianteSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  articulo_id: z.string().trim().min(1, "ID obligatorio"),
  sku: z
    .string()
    .trim()
    .min(1, "SKU obligatorio")
    .transform((v) => v.toUpperCase()),
  nombre: z.string().trim().min(1, "Nombre de variante obligatorio"),
  codigo_barras: z.string().trim().optional().nullable(),
  atributos: z.record(z.string(), z.string()).default({}),
  precio_venta: z.coerce.number().min(0).optional().nullable(),
});

export const costeArticuloSchema = z.object({
  articulo_id: z.string().trim().min(1, "ID obligatorio"),
  variante_id: z.string().trim().min(1, "ID obligatorio").optional().nullable(),
  coste_compra: z.coerce.number().min(0),
});

export const escandalloSchema = z.object({
  articulo_id: z.string().trim().min(1, "ID obligatorio"),
  variante_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  cantidad_base: z.coerce.number().positive().default(1),
  coste_indirecto: z.coerce.number().min(0).default(0),
  notas: z.string().trim().optional().nullable(),
});

export const escandalloLineaSchema = z.object({
  escandallo_id: z.string().trim().min(1, "ID obligatorio"),
  articulo_padre_id: z.string().trim().min(1, "ID obligatorio"),
  componente_articulo_id: z.string().trim().min(1, "Selecciona un componente"),
  componente_variante_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  cantidad: z.coerce.number().positive("La cantidad debe ser mayor que 0"),
  unidad: z.string().trim().min(1).default("ud"),
  merma_pct: z.coerce.number().min(0).max(99.99).default(0),
  opcional: z.boolean().default(false),
});

export const escandalloOperacionSchema = z.object({
  escandallo_id: z.string().trim().min(1, "ID obligatorio"),
  articulo_padre_id: z.string().trim().min(1, "ID obligatorio"),
  nombre: z.string().trim().min(2, "Nombre de operación obligatorio"),
  tiempo_minutos: z.coerce.number().min(0),
  coste_hora: z.coerce.number().min(0),
});

export const importarArticulosCsvSchema = z.object({
  csvText: z.string().min(1, "Contenido CSV vacío"),
});
