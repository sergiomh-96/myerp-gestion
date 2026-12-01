import { z } from "zod";
import { isValidSpanishTaxId, normalizeTaxId } from "@/lib/validation/nif";
import { isValidIban, normalizeIban } from "@/lib/validation/iban";

export const TIPOS_PAGO_PROVEEDOR = [
  { value: "transferencia", label: "Transferencia bancaria" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "domiciliacion", label: "Domiciliación SEPA" },
  { value: "efectivo", label: "Efectivo" },
  { value: "paypal", label: "PayPal" },
  { value: "confirming", label: "Confirming" },
  { value: "pagare", label: "Pagaré" },
] as const;

export const proveedorSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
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
  direccion: z.string().trim().optional().nullable(),
  codigo_postal: z.string().trim().optional().nullable(),
  ciudad: z.string().trim().optional().nullable(),
  provincia: z.string().trim().optional().nullable(),
  pais: z.string().trim().length(2, "Código de país ISO 2 (ej. ES)").default("ES"),
  web: z.string().trim().optional().nullable(),
  plazo_entrega_dias: z.coerce.number().int().min(0).optional().nullable(),
  regimen_fiscal: z
    .enum(["iva_general", "recargo_equivalencia", "exento", "intracomunitario", "exportacion"])
    .default("iva_general"),
  descuento_pct: z.coerce.number().min(0).max(100).default(0),
  aplica_irpf: z.boolean().default(false),
  irpf_pct: z.coerce.number().min(0).max(100).default(0),
  iban: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? normalizeIban(v) : ""))
    .refine((v) => !v || isValidIban(v), "IBAN no válido"),
  tipos_pago_aceptados: z.array(z.string().trim().min(1)).default([]),
  activo: z.boolean().default(true),
  notas: z.string().trim().optional().nullable(),
});

export const contactoProveedorSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  proveedor_id: z.string().trim().min(1, "ID de proveedor obligatorio"),
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  cargo: z.string().trim().optional().nullable(),
  email: z.string().trim().email("Email no válido").optional().or(z.literal("")).nullable(),
  telefono: z.string().trim().optional().nullable(),
  es_principal: z.boolean().default(false),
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
