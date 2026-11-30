import { z } from "zod";
import { isValidIban, normalizeIban } from "@/lib/validation/iban";

export const cobroPagoSchema = z.object({
  vencimiento_id: z.string().trim().min(1, "ID obligatorio"),
  importe: z.coerce.number().positive("El importe debe ser mayor que 0"),
  fecha: z.string().min(10),
  cuenta_bancaria_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  referencia: z.string().trim().optional().nullable(),
});

export const gastoSchema = z.object({
  proveedor_nombre: z.string().trim().min(2, "Proveedor obligatorio"),
  proveedor_nif: z.string().trim().optional().nullable(),
  categoria: z.string().trim().min(1).default("General"),
  numero_factura: z.string().trim().optional().nullable(),
  fecha: z.string().min(10),
  base_imponible: z.coerce.number().min(0),
  iva_pct: z.coerce.number().min(0).max(100).default(21),
  irpf_pct: z.coerce.number().min(0).max(100).default(0),
  iva_deducible: z.boolean().default(true),
  notas: z.string().trim().optional().nullable(),
});

export const cuentaBancariaSchema = z.object({
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  iban: z
    .string()
    .trim()
    .transform(normalizeIban)
    .refine(isValidIban, "IBAN no válido"),
  saldo_inicial: z.coerce.number().default(0),
});
