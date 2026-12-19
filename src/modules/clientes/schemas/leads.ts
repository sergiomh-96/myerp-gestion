import { z } from "zod";
import { isValidSpanishTaxId, normalizeTaxId } from "@/lib/validation/nif";
import { normalizeSectorCliente, type SectorCliente } from "@/lib/constants/spain";

export const ESTADOS_LEAD = [
  "nuevo",
  "contactado",
  "cualificado",
  "convertido",
  "descartado",
] as const;

export type EstadoLead = (typeof ESTADOS_LEAD)[number];

/** Limpia el prefijo "p:" que añade Meta Lead Ads a los teléfonos */
export function cleanPhoneNumber(raw: unknown): string | null {
  if (raw == null) return null;
  const s = String(raw).trim().replace(/^p:/i, "").trim();
  return s || null;
}

/** Limpia el prefijo "z:" que añade Meta Lead Ads a los códigos postales */
export function cleanPostCode(raw: unknown): string | null {
  if (raw == null) return null;
  const s = String(raw).trim().replace(/^z:/i, "").trim();
  return s || null;
}

export function normalizePlatform(raw: unknown): string | null {
  if (raw == null) return null;
  const s = String(raw).trim().toLowerCase();
  return s || null;
}

export function formatPlatformLabel(platform: string | null | undefined): string {
  if (!platform) return "—";
  const key = platform.trim().toLowerCase();
  const map: Record<string, string> = {
    fb: "Facebook",
    facebook: "Facebook",
    ig: "Instagram",
    instagram: "Instagram",
    tiktok: "TikTok",
    tt: "TikTok",
    google: "Google Ads",
    google_ads: "Google Ads",
    linkedin: "LinkedIn",
    web: "Web",
  };
  return map[key] ?? platform;
}

export function parseIsoDate(raw: unknown): string | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

const KNOWN_LEAD_KEYS = new Set([
  "id",
  "external_id",
  "created_time",
  "ad_id",
  "ad_name",
  "adset_id",
  "adset_name",
  "campaign_id",
  "campaign_name",
  "form_id",
  "form_name",
  "is_organic",
  "platform",
  "email",
  "first_name",
  "last_name",
  "phone_number",
  "country",
  "city",
  "post_code",
  "lead_status",
  "priority",
]);

export interface NormalizedLeadInput {
  external_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone_number: string | null;
  city: string | null;
  country: string | null;
  post_code: string | null;
  platform: string | null;
  campaign_id: string | null;
  campaign_name: string | null;
  adset_id: string | null;
  adset_name: string | null;
  ad_id: string | null;
  ad_name: string | null;
  form_id: string | null;
  form_name: string | null;
  is_organic: boolean;
  created_time: string | null;
  lead_status: string | null;
  priority: string | null;
  datos_extra: Record<string, string>;
}

/**
 * Normaliza una fila cruda de Google Sheets / CSV / Webhook (Meta Ads, TikTok, etc.)
 * al formato de columnas de `public.leads`, guardando preguntas adicionales en `datos_extra`.
 */
export function normalizeRawLeadRow(
  rawRow: Record<string, unknown>,
): NormalizedLeadInput {
  const lowerMap: Record<string, unknown> = {};
  const extra: Record<string, string> = {};

  for (const [key, value] of Object.entries(rawRow)) {
    const cleanKey = key.trim();
    if (!cleanKey) continue;
    const lowerKey = cleanKey.toLowerCase();
    lowerMap[lowerKey] = value;

    if (!KNOWN_LEAD_KEYS.has(lowerKey)) {
      const strVal = value == null ? "" : String(value).trim();
      if (strVal) {
        extra[cleanKey] = strVal;
      }
    }
  }

  const getStr = (k: string): string | null => {
    const v = lowerMap[k];
    if (v == null) return null;
    const s = String(v).trim();
    return s || null;
  };

  const rawOrganic = getStr("is_organic")?.toLowerCase();
  const isOrganic =
    rawOrganic === "true" || rawOrganic === "1" || rawOrganic === "sí" || rawOrganic === "si";

  return {
    external_id: getStr("external_id") ?? getStr("id"),
    first_name: getStr("first_name"),
    last_name: getStr("last_name"),
    email: getStr("email")?.toLowerCase() ?? null,
    phone_number: cleanPhoneNumber(lowerMap["phone_number"]),
    city: getStr("city"),
    country: getStr("country")?.toUpperCase() ?? null,
    post_code: cleanPostCode(lowerMap["post_code"]),
    platform: normalizePlatform(lowerMap["platform"]),
    campaign_id: getStr("campaign_id"),
    campaign_name: getStr("campaign_name"),
    adset_id: getStr("adset_id"),
    adset_name: getStr("adset_name"),
    ad_id: getStr("ad_id"),
    ad_name: getStr("ad_name"),
    form_id: getStr("form_id"),
    form_name: getStr("form_name"),
    is_organic: isOrganic,
    created_time: parseIsoDate(lowerMap["created_time"]),
    lead_status: getStr("lead_status"),
    priority: getStr("priority"),
    datos_extra: extra,
  };
}

/** Infiere el sector de cliente a partir de los campos extra del formulario del lead */
export function inferSectorFromDatosExtra(
  datosExtra: Record<string, unknown> | null | undefined,
): SectorCliente | "" {
  if (!datosExtra || typeof datosExtra !== "object") return "";
  for (const [k, v] of Object.entries(datosExtra)) {
    if (!v) continue;
    const keyNorm = k.toLowerCase();
    const valStr = String(v).trim().toLowerCase();
    if (keyNorm.includes("perfil") || keyNorm.includes("sector") || keyNorm.includes("profesion")) {
      if (valStr.includes("integrador")) return "integrador";
      if (valStr.includes("electr")) return "instalador_electrico";
      if (valStr.includes("clima")) return "instalador_clima";
      if (valStr.includes("particular")) return "particular";
      if (valStr.includes("arquitect")) return "arquitecto";
      if (valStr.includes("ingenier")) return "ingeniero";
      if (valStr.includes("reform")) return "reformista";
      if (valStr.includes("fontan")) return "fontanero";
      if (valStr.includes("distrib")) return "distribuidor";
      const direct = normalizeSectorCliente(valStr);
      if (direct) return direct;
    }
  }
  return "";
}

/** Busca un posible nombre de empresa en datos_extra */
export function inferEmpresaFromDatosExtra(
  datosExtra: Record<string, unknown> | null | undefined,
  city: string | null | undefined,
): string {
  if (!datosExtra || typeof datosExtra !== "object") return "";
  for (const [k, v] of Object.entries(datosExtra)) {
    if (!v) continue;
    const keyNorm = k.toLowerCase();
    if (keyNorm.includes("empresa") || keyNorm.includes("company")) {
      const val = String(v).trim();
      if (!val) continue;
      if (city && val.toLowerCase() === city.trim().toLowerCase()) continue;
      if (val.toLowerCase() === "yo") continue;
      return val;
    }
  }
  return "";
}

export const leadSchema = z.object({
  id: z.string().trim().min(1).optional(),
  first_name: z.string().trim().optional().nullable(),
  last_name: z.string().trim().optional().nullable(),
  email: z.string().trim().email("Email no válido").optional().or(z.literal("")).nullable(),
  phone_number: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
  country: z.string().trim().optional().nullable(),
  post_code: z.string().trim().optional().nullable(),
  platform: z.string().trim().optional().nullable(),
  campaign_name: z.string().trim().optional().nullable(),
  adset_name: z.string().trim().optional().nullable(),
  ad_name: z.string().trim().optional().nullable(),
  created_time: z.string().trim().optional().nullable(),
  estado: z.enum(ESTADOS_LEAD).default("nuevo"),
  notas: z.string().trim().optional().nullable(),
});

export const actualizarEstadoLeadSchema = z.object({
  id: z.string().trim().min(1, "ID obligatorio"),
  estado: z.enum(ESTADOS_LEAD),
});

export const importarLeadsCsvSchema = z.object({
  csvText: z.string().min(1, "Contenido CSV vacío"),
});

export const convertirLeadAClienteSchema = z.object({
  lead_id: z.string().trim().min(1, "ID de lead obligatorio"),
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
  // Dirección principal opcional (pre-rellenada con city, post_code, country)
  direccion: z.string().trim().optional().nullable(),
  codigo_postal: z.string().trim().optional().nullable(),
  ciudad: z.string().trim().optional().nullable(),
  provincia: z.string().trim().optional().nullable(),
  pais: z.string().trim().optional().nullable(),
});
