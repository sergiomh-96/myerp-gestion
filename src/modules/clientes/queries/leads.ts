import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppContext } from "@/lib/auth/context";
import { ESTADOS_LEAD, type EstadoLead } from "@/modules/clientes/schemas/leads";

export async function listarLeads(
  ctx: AppContext,
  params: {
    q?: string;
    estado?: string;
    platform?: string;
    page?: number;
    pageSize?: number;
  },
) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = params.pageSize ?? 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("leads")
    .select("*", { count: "exact" })
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("created_time", { ascending: false, nullsFirst: false })
    .order("creado_en", { ascending: false })
    .range(from, to);

  if (params.q?.trim()) {
    const term = `%${params.q.trim()}%`;
    query = query.or(
      [
        `first_name.ilike.${term}`,
        `last_name.ilike.${term}`,
        `email.ilike.${term}`,
        `phone_number.ilike.${term}`,
        `city.ilike.${term}`,
        `campaign_name.ilike.${term}`,
        `adset_name.ilike.${term}`,
        `ad_name.ilike.${term}`,
      ].join(","),
    );
  }

  if (params.estado && (ESTADOS_LEAD as readonly string[]).includes(params.estado)) {
    query = query.eq("estado", params.estado as EstadoLead);
  }

  if (params.platform?.trim() && params.platform !== "all") {
    query = query.eq("platform", params.platform.trim().toLowerCase());
  }

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);

  // Obtener plataformas distintas disponibles para el filtro
  const { data: platRows } = await supabase
    .from("leads")
    .select("platform")
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .not("platform", "is", null);

  const platforms = Array.from(
    new Set(
      (platRows ?? [])
        .map((r) => r.platform?.trim().toLowerCase())
        .filter((p): p is string => Boolean(p)),
    ),
  ).sort();

  return {
    items: data ?? [],
    total: count ?? 0,
    page,
    pageSize,
    platforms,
  };
}

export async function obtenerConfigWebhookLeads(ctx: AppContext): Promise<{
  webhookToken: string | null;
  activa: boolean;
}> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("integraciones_config")
      .select("activa, ajustes")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("proveedor", "google_sheets")
      .is("eliminado_en", null)
      .maybeSingle();

    if (!data) {
      return { webhookToken: null, activa: false };
    }
    const ajustes =
      data.ajustes && typeof data.ajustes === "object" && !Array.isArray(data.ajustes)
        ? (data.ajustes as Record<string, unknown>)
        : {};
    const token = typeof ajustes.webhook_token === "string" ? ajustes.webhook_token : null;
    return { webhookToken: token, activa: Boolean(data.activa) };
  } catch {
    return { webhookToken: null, activa: false };
  }
}
