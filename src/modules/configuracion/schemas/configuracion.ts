import { z } from "zod";
import { isValidSpanishTaxId, normalizeTaxId } from "@/lib/validation/nif";
import { isValidIban, normalizeIban } from "@/lib/validation/iban";

export const organizacionSchema = z.object({
  nombre: z.string().trim().min(2, "El nombre es obligatorio"),
  nif: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? normalizeTaxId(v) : ""))
    .refine((v) => !v || isValidSpanishTaxId(v), "NIF/CIF español no válido"),
  modulos_activos: z.record(z.string(), z.boolean()).optional(),
});

export const emisorSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  nif: z
    .string()
    .trim()
    .min(1, "El NIF/CIF es obligatorio")
    .transform(normalizeTaxId)
    .refine(isValidSpanishTaxId, "NIF/NIE/CIF español no válido"),
  nombre_fiscal: z.string().trim().min(2, "El nombre fiscal es obligatorio"),
  nombre_comercial: z.string().trim().optional().nullable(),
  regimen: z.enum(["autonomo", "sociedad"]),
  direccion: z.string().trim().optional().nullable(),
  codigo_postal: z.string().trim().optional().nullable(),
  ciudad: z.string().trim().optional().nullable(),
  provincia: z.string().trim().optional().nullable(),
  pais: z.string().trim().length(2).default("ES"),
  email: z
    .string()
    .trim()
    .email("Email no válido")
    .optional()
    .or(z.literal(""))
    .nullable(),
  telefono: z.string().trim().optional().nullable(),
  iban: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? normalizeIban(v) : ""))
    .refine((v) => !v || isValidIban(v), "IBAN no válido"),
  pie_legal: z.string().trim().optional().nullable(),
  clausulas_documentos: z
    .object({
      presupuesto: z.string().trim().optional().default(""),
      pedido: z.string().trim().optional().default(""),
      albaran: z.string().trim().optional().default(""),
      factura: z.string().trim().optional().default(""),
    })
    .optional(),
  irpf_defecto_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  activo: z.boolean().default(true),
});

export const serieSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  emisor_id: z.string().trim().min(1, "Selecciona un emisor"),
  tipo_documento: z.enum([
    "presupuesto",
    "pedido",
    "albaran",
    "factura",
    "rectificativa",
    "simplificada",
    "pedido_compra",
    "orden_fabricacion",
  ]),
  codigo: z
    .string()
    .trim()
    .min(1, "Código obligatorio")
    .max(12)
    .transform((v) => v.toUpperCase()),
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  prefijo: z.string().trim().min(1, "Prefijo obligatorio").max(20),
  ejercicio: z.coerce.number().int().min(2000).max(2100),
  siguiente_numero: z.coerce.number().int().min(1).default(1000),
  digitos: z.coerce.number().int().min(1).max(10).default(5),
  por_defecto: z.boolean().default(false),
  activa: z.boolean().default(true),
});

export const impuestoSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  tipo: z.enum(["iva", "recargo", "irpf"]),
  codigo: z
    .string()
    .trim()
    .min(2, "Código obligatorio")
    .transform((v) => v.toUpperCase()),
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  porcentaje: z.coerce.number().min(0).max(100),
  clave_fiscal: z.string().trim().optional().nullable(),
  por_defecto: z.boolean().default(false),
  activo: z.boolean().default(true),
});

export const formaPagoSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  tipo: z.enum([
    "transferencia",
    "tarjeta",
    "domiciliacion",
    "efectivo",
    "pasarela",
    "otro",
  ]),
  por_defecto: z.boolean().default(false),
  activa: z.boolean().default(true),
});

export const invitarUsuarioSchema = z.object({
  email: z.string().trim().email("Introduce un email válido").toLowerCase(),
  nombre_completo: z.string().trim().min(2, "Nombre obligatorio"),
  rol_id: z.string().trim().min(1, "Selecciona un rol"),
  acceso_todos_emisores: z.boolean().default(false),
  emisor_ids: z.array(z.string().trim().min(1, "ID obligatorio")).default([]),
});

export const actualizarMiembroSchema = z.object({
  miembro_id: z.string().trim().min(1, "ID obligatorio"),
  rol_id: z.string().trim().min(1, "ID obligatorio"),
  acceso_todos_emisores: z.boolean(),
  emisor_ids: z.array(z.string().trim().min(1, "ID obligatorio")).default([]),
  estado: z.enum(["invitado", "activo", "desactivado"]),
});

export const idSchema = z.object({ id: z.string().trim().min(1, "ID obligatorio") });
