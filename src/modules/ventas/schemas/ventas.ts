import { z } from "zod";

export const crearDocumentoSchema = z.object({
  tipo: z.enum([
    "presupuesto",
    "pedido",
    "albaran",
    "factura",
    "rectificativa",
    "simplificada",
  ]),
  cliente_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  fecha_emision: z.string().min(10),
  regimen_fiscal: z
    .enum([
      "iva_general",
      "recargo_equivalencia",
      "exento",
      "intracomunitario",
      "exportacion",
    ])
    .default("iva_general"),
  aplica_irpf: z.boolean().default(false),
  irpf_pct: z.coerce.number().min(0).max(100).default(0),
  observaciones: z.string().trim().optional().nullable(),
});

export const lineaDocumentoSchema = z.object({
  documento_id: z.string().trim().min(1, "ID obligatorio"),
  articulo_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  descripcion: z.string().trim().min(1, "Descripción obligatoria"),
  cantidad: z.coerce.number(),
  unidad: z.string().trim().default("ud"),
  precio_unitario: z.coerce.number(),
  descuento_pct: z.coerce.number().min(0).max(100).default(0),
  iva_pct: z.coerce.number().min(0).max(100).default(21),
  recargo_pct: z.coerce.number().min(0).max(100).default(0),
  es_opcional: z.boolean().default(false),
});

export const convertirDocumentoSchema = z.object({
  origen_id: z.string().trim().min(1, "ID obligatorio"),
  tipo_destino: z.enum([
    "presupuesto",
    "pedido",
    "albaran",
    "factura",
    "rectificativa",
    "simplificada",
  ]),
});

export const docIdSchema = z.object({
  documento_id: z.string().trim().min(1, "ID obligatorio"),
});
