import { z } from "zod";

export const ordenFabricacionSchema = z.object({
  codigo: z
    .string()
    .trim()
    .min(2, "Código obligatorio")
    .transform((v) => v.toUpperCase()),
  articulo_id: z.string().trim().min(1, "Selecciona un producto"),
  escandallo_id: z.string().trim().min(1, "Selecciona un escandallo"),
  cantidad: z.coerce.number().positive("La cantidad debe ser mayor que 0"),
  almacen_origen_id: z.string().trim().min(1, "Selecciona almacén de materiales"),
  almacen_destino_id: z.string().trim().min(1, "Selecciona almacén de destino"),
  fecha_prevista: z.string().optional().nullable(),
  notas: z.string().trim().optional().nullable(),
});

export const terminarOfSchema = z.object({
  of_id: z.string().trim().min(1, "ID obligatorio"),
  codigo_lote_salida: z
    .string()
    .trim()
    .min(2, "Introduce un código de lote de salida")
    .transform((v) => v.toUpperCase()),
});
