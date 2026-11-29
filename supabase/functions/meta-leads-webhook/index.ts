// Supabase Edge Function: meta-leads-webhook
// Verificación X-Hub-Signature-256 + idempotencia en webhook_eventos + alta de cliente potencial
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function verifyMetaSignature(body: string, signature: string, appSecret: string): Promise<boolean> {
  if (!signature.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const hex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `sha256=${hex}` === signature;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const verifyToken = Deno.env.get("META_VERIFY_TOKEN");
    if (
      url.searchParams.get("hub.mode") === "subscribe" &&
      url.searchParams.get("hub.verify_token") === verifyToken
    ) {
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  const appSecret = Deno.env.get("META_APP_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const orgId = Deno.env.get("META_ORGANIZACION_ID");

  if (!appSecret || !supabaseUrl || !serviceKey || !orgId) {
    return new Response("Missing configuration", { status: 500 });
  }

  const rawBody = await req.text();
  const sig = req.headers.get("x-hub-signature-256") ?? "";
  if (!(await verifyMetaSignature(rawBody, sig, appSecret))) {
    return new Response("Invalid signature", { status: 401 });
  }

  const payload = JSON.parse(rawBody);
  const leadId =
    payload.entry?.[0]?.changes?.[0]?.value?.leadgen_id ?? crypto.randomUUID();

  const supabase = createClient(supabaseUrl, serviceKey);
  const { error: evErr } = await supabase.from("webhook_eventos").insert({
    organizacion_id: orgId,
    proveedor: "meta_ads",
    evento_id: String(leadId),
    topic: "leadgen",
    payload,
    estado: "pendiente",
  });

  if (evErr?.code === "23505") {
    return new Response(JSON.stringify({ ok: true, deduplicated: true }), { status: 200 });
  }
  if (evErr) return new Response(evErr.message, { status: 500 });

  await supabase.from("clientes").insert({
    organizacion_id: orgId,
    nombre: `Lead Meta Ads #${leadId}`,
    estado: "potencial",
    origen: "Meta Ads",
  });

  await supabase
    .from("webhook_eventos")
    .update({ estado: "procesado", procesado_en: new Date().toISOString() })
    .eq("proveedor", "meta_ads")
    .eq("evento_id", String(leadId));

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
});
