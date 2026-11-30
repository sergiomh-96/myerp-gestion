import { z } from "zod";
import { isValidSpanishTaxId, normalizeTaxId } from "@/lib/validation/nif";

export const proveedorSchema = z.object({
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  nif: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? normalizeTaxId(v) : ""))
    .refine((v) => !v || isValidSpanishTaxId(v), "NIF/CIF español no válido"),
  email: z.string().trim().email("Email no válido").optional().or(z.literal("")).nullable(),
  telefono: z.string().trim().optional().nullable(),
  plazo_entrega_dias: z.coerce.number().int().min(0).optional().nullable(),
});

export const pedidoCompraSchema = z.object({
  codigo: z
    .string()
    .trim()
    .min(2, "Código obligatorio")
    .transform((v) => v.toUpperCase()),
  proveedor_id: z.string().trim().min(1, "Selecciona un proveedor"),
  almacen_destino_id: z.string().trim().min(1, "Selecciona un almacén"),
  articulo_id: z.string().trim().min(1, "Selecciona un artículo"),
  cantidad_pedida: z.coerce.number().positive("Cantidad debe ser mayor que 0"),
  coste_unitario: z.coerce.number().min(0).default(0),
  iva_pct: z.coerce.number().min(0).max(100).default(21),
});

export const recibirPedidoSchema = z.object({
  pedido_id: z.string().trim().min(1, "ID obligatorio"),
  codigo_lote: z.string().trim().optional().nullable(),
});
