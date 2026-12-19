import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeRawLeadRow } from "@/modules/clientes/schemas/leads";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractToken(req: NextRequest): string | null {
  const headerToken = req.headers.get("x-webhook-token")?.trim();
  if (headerToken) return headerToken;
  const auth = req.headers.get("authorization")?.trim();
  if (auth?.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim() || null;
  }
  return null;
}

async function resolveOrganizacionByToken(token: string): Promise<string | null> {
  // 1. Opción por variables de entorno (opcional)
  const envSecret = process.env.LEADS_WEBHOOK_SECRET?.trim();
  const envOrgId = process.env.LEADS_ORGANIZACION_ID?.trim();
  if (envSecret && envOrgId && safeEqual(token, envSecret)) {
    return envOrgId;
  }

  // 2. Opción por configuración guardada en integraciones_config (google_sheets)
  const admin = createAdminClient();
  const { data: configs, error } = await admin
    .from("integraciones_config")
    .select("organizacion_id, ajustes")
    .eq("proveedor", "google_sheets")
    .eq("activa", true)
    .is("eliminado_en", null);

  if (error || !configs) return null;

  for (const cfg of configs) {
    const ajustes =
      cfg.ajustes && typeof cfg.ajustes === "object" && !Array.isArray(cfg.ajustes)
        ? (cfg.ajustes as Record<string, unknown>)
        : {};
    const savedToken =
      typeof ajustes.webhook_token === "string" ? ajustes.webhook_token.trim() : "";
    if (savedToken && safeEqual(token, savedToken)) {
      return cfg.organizacion_id;
    }
  }

  return null;
}

function computeFallbackExternalId(norm: ReturnType<typeof normalizeRawLeadRow>): string {
  const fingerprint = [
    norm.email ?? "",
    norm.phone_number ?? "",
    norm.first_name ?? "",
    norm.last_name ?? "",
    norm.created_time ?? "",
    norm.campaign_name ?? "",
  ]
    .join("|")
    .toLowerCase();
  const hash = crypto.createHash("sha256").update(fingerprint).digest("hex").slice(0, 20);
  return `sheet:${hash}`;
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "leads-webhook" });
}

export async function POST(req: NextRequest) {
  try {
    const token = extractToken(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Falta cabecera X-Webhook-Token" },
        { status: 401 },
      );
    }

    const organizacionId = await resolveOrganizacionByToken(token);
    if (!organizacionId) {
      return NextResponse.json(
        { ok: false, error: "Token de webhook inválido o integración inactiva" },
        { status: 401 },
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "JSON inválido" },
        { status: 400 },
      );
    }

    let rawRows: Record<string, unknown>[] = [];
    if (Array.isArray(body)) {
      rawRows = body.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object" && !Array.isArray(item)),
      );
    } else if (body && typeof body === "object") {
      const obj = body as Record<string, unknown>;
      if (Array.isArray(obj.leads)) {
        rawRows = obj.leads.filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object" && !Array.isArray(item)),
        );
      } else {
        rawRows = [obj];
      }
    }

    if (rawRows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No se recibieron filas de leads válidas" },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    let insertados = 0;
    let duplicados = 0;
    const errores: string[] = [];

    for (let i = 0; i < rawRows.length; i++) {
      const raw = rawRows[i];
      if (!raw) continue;
      const norm = normalizeRawLeadRow(raw);

      if (!norm.first_name && !norm.last_name && !norm.email && !norm.phone_number) {
        errores.push(`Fila ${i + 1}: sin datos identificativos (nombre, email o teléfono)`);
        continue;
      }

      const externalId = norm.external_id ?? computeFallbackExternalId(norm);

      // Comprobar idempotencia sin sobreescribir el estado comercial del lead si ya existe
      const { data: existing } = await admin
        .from("leads")
        .select("id")
        .eq("organizacion_id", organizacionId)
        .eq("external_id", externalId)
        .maybeSingle();

      if (existing) {
        duplicados++;
        continue;
      }

      const { error: insErr } = await admin.from("leads").insert({
        organizacion_id: organizacionId,
        ...norm,
        external_id: externalId,
        estado: "nuevo",
      });

      if (insErr) {
        if (insErr.code === "23505") {
          duplicados++;
        } else {
          errores.push(`Fila ${i + 1}: ${insErr.message}`);
        }
        continue;
      }

      insertados++;
    }

    return NextResponse.json(
      { ok: true, insertados, duplicados, errores },
      { status: 200 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
