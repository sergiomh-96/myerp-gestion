import { z } from "zod";
import { isValidSpanishTaxId, normalizeTaxId } from "@/lib/validation/nif";
import { isValidIban, normalizeIban } from "@/lib/validation/iban";

export const clienteSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  codigo: z.string().trim().optional().nullable(),
  nombre: z.string().trim().min(2, "El nombre o razón social es obligatorio"),
  nombre_comercial: z.string().trim().optional().nullable(),
  nif: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? normalizeTaxId(v) : ""))
    .refine((v) => !v || isValidSpanishTaxId(v), "NIF/NIE/CIF español no válido"),
  tipo: z.enum(["empresa", "particular"]).default("empresa"),
  email: z.string().trim().email("Email no válido").optional().or(z.literal("")).nullable(),
  telefono: z.string().trim().optional().nullable(),
  web: z.string().trim().optional().nullable(),
  origen: z.string().trim().optional().nullable(),
  sector: z
    .enum([
      "instalador_clima",
      "instalador_electrico",
      "distribuidor",
      "reformista",
      "particular",
      "fontanero",
      "integrador",
      "arquitecto",
      "ingeniero",
    ])
    .optional()
    .nullable(),
  estado: z.enum(["potencial", "activo", "inactivo"]).default("activo"),
  notas: z.string().trim().optional().nullable(),
});

export const contactoClienteSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  cliente_id: z.string().trim().min(1, "ID obligatorio"),
  nombre: z.string().trim().min(2, "Nombre obligatorio"),
  cargo: z.string().trim().optional().nullable(),
  email: z.string().trim().email("Email no válido").optional().or(z.literal("")).nullable(),
  telefono: z.string().trim().optional().nullable(),
  es_principal: z.boolean().default(false),
});

export const direccionClienteSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio").optional(),
  cliente_id: z.string().trim().min(1, "ID obligatorio"),
  tipo: z.enum(["facturacion", "entrega", "ambas"]).default("ambas"),
  etiqueta: z.string().trim().optional().nullable(),
  direccion: z.string().trim().min(3, "Dirección obligatoria"),
  codigo_postal: z.string().trim().optional().nullable(),
  ciudad: z.string().trim().optional().nullable(),
  provincia: z.string().trim().optional().nullable(),
  pais: z.string().trim().length(2).default("ES"),
  es_principal: z.boolean().default(false),
});

export const condicionesClienteSchema = z.object({
  cliente_id: z.string().trim().min(1, "ID obligatorio"),
  forma_pago_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  plazo_pago_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  tarifa_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  descuento_pct: z.coerce.number().min(0).max(100).default(0),
  regimen_fiscal: z
    .enum(["iva_general", "recargo_equivalencia", "exento", "intracomunitario", "exportacion"])
    .default("iva_general"),
  aplica_irpf: z.boolean().default(false),
  irpf_id: z.string().trim().min(1, "ID obligatorio").optional().nullable().or(z.literal("")),
  iban: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? normalizeIban(v) : ""))
    .refine((v) => !v || isValidIban(v), "IBAN no válido"),
  mandato_sepa: z.string().trim().optional().nullable(),
});

export const notaEntidadSchema = z.object({
  entidad_tipo: z.string().min(2),
  entidad_id: z.string().trim().min(1, "ID obligatorio"),
  contenido: z.string().trim().min(1, "La nota no puede estar vacía"),
});

export const importarClientesCsvSchema = z.object({
  csvText: z.string().min(1, "Contenido CSV vacío"),
});
