import { z } from "zod";

export const almacenSchema = z.object({
  codigo: z
    .string()
    .trim()
    .min(1, "Código obligatorio")
    .transform((v) => v.toUpperCase()),
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  tipo: z.enum(["normal", "produccion", "transito", "devoluciones"]).default("normal"),
  direccion: z.string().trim().optional().nullable(),
});

export const movimientoStockSchema = z.object({
  articulo_id: z.string().trim().min(1, "Selecciona un artículo"),
  almacen_id: z.string().trim().min(1, "Selecciona un almacén"),
  lote_codigo: z.string().trim().optional().nullable(),
  cantidad: z.coerce.number().refine((v) => v !== 0, "La cantidad no puede ser 0"),
  coste_unitario: z.coerce.number().min(0).default(0),
  tipo: z.enum([
    "compra",
    "venta",
    "fabricacion_consumo",
    "fabricacion_entrada",
    "traspaso",
    "ajuste",
    "devolucion",
  ]),
  notas: z.string().trim().optional().nullable(),
});

export const traspasoStockSchema = z.object({
  articulo_id: z.string().trim().min(1, "ID obligatorio"),
  almacen_origen_id: z.string().trim().min(1, "ID obligatorio"),
  almacen_dest_id: z.string().trim().min(1, "ID obligatorio"),
  cantidad: z.coerce.number().positive(),
  notas: z.string().trim().optional().nullable(),
});

export const trazabilidadQuerySchema = z.object({
  lote_id: z.string().trim().min(1, "ID obligatorio"),
});
