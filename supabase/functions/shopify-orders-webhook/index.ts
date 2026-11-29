// Supabase Edge Function: shopify-orders-webhook
// Verificación HMAC-SHA256 + idempotencia en webhook_eventos + alta de pedido de venta
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function verifyShopifyHmac(body: string, signature: string, secret: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const computed = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
  return computed === signature;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const secret = Deno.env.get("SHOPIFY_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const orgId = Deno.env.get("SHOPIFY_ORGANIZACION_ID");
  const emisorId = Deno.env.get("SHOPIFY_EMISOR_ID");

  if (!secret || !supabaseUrl || !serviceKey || !orgId || !emisorId) {
    return new Response("Missing configuration", { status: 500 });
  }

  const rawBody = await req.text();
  const hmac = req.headers.get("x-shopify-hmac-sha256") ?? "";
  const valid = await verifyShopifyHmac(rawBody, hmac, secret);
  if (!valid) {
    return new Response("Invalid HMAC signature", { status: 401 });
  }

  const eventoId = req.headers.get("x-shopify-webhook-id") ?? crypto.randomUUID();
  const topic = req.headers.get("x-shopify-topic") ?? "orders/create";
  const payload = JSON.parse(rawBody);

  const supabase = createClient(supabaseUrl, serviceKey);

  // 1. Idempotencia: insertar evento; si ya existe (23505), devolver 200 sin duplicar
  const { error: insertErr } = await supabase.from("webhook_eventos").insert({
    organizacion_id: orgId,
    proveedor: "shopify",
    evento_id: eventoId,
    topic,
    payload,
    estado: "pendiente",
  });

  if (insertErr?.code === "23505") {
    return new Response(JSON.stringify({ ok: true, deduplicated: true }), { status: 200 });
  }
  if (insertErr) {
    return new Response(insertErr.message, { status: 500 });
  }

  try {
    const email = payload.email || payload.customer?.email || null;
    const customerName =
      [payload.customer?.first_name, payload.customer?.last_name].filter(Boolean).join(" ") ||
      email ||
      "Cliente Shopify";

    let clienteId: string | null = null;
    if (email) {
      const { data: existing } = await supabase
        .from("clientes")
        .select("id")
        .eq("organizacion_id", orgId)
        .eq("email", email)
        .is("eliminado_en", null)
        .maybeSingle();
      clienteId = existing?.id ?? null;
    }

    if (!clienteId) {
      const { data: created } = await supabase
        .from("clientes")
        .insert({
          organizacion_id: orgId,
          nombre: customerName,
          email,
          tipo: "particular",
          origen: "Shopify",
        })
        .select("id")
        .single();
      clienteId = created?.id ?? null;
    }

    const { data: pedido, error: pedErr } = await supabase
      .from("documentos_venta")
      .insert({
        organizacion_id: orgId,
        emisor_id: emisorId,
        cliente_id: clienteId,
        tipo: "pedido",
        estado: "confirmado",
        observaciones: `Pedido Shopify #${payload.order_number ?? payload.id}`,
      })
      .select("id")
      .single();

    if (pedErr || !pedido) throw new Error(pedErr?.message ?? "Error creando pedido");

    const lineItems = Array.isArray(payload.line_items) ? payload.line_items : [];
    if (lineItems.length > 0) {
      await supabase.from("documento_lineas").insert(
        lineItems.map((item: { title?: string; quantity?: number; price?: string }, idx: number) => ({
          organizacion_id: orgId,
          documento_id: pedido.id,
          descripcion: item.title ?? "Producto Shopify",
          cantidad: Number(item.quantity ?? 1),
          precio_unitario: Number(item.price ?? 0),
          iva_pct: 21,
          orden: idx,
        })),
      );
      await supabase.rpc("fn_calcular_documento", { p_documento_id: pedido.id });
    }

    await supabase
      .from("webhook_eventos")
      .update({ estado: "procesado", procesado_en: new Date().toISOString() })
      .eq("proveedor", "shopify")
      .eq("evento_id", eventoId);

    return new Response(JSON.stringify({ ok: true, pedidoId: pedido.id }), { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error desconocido";
    await supabase
      .from("webhook_eventos")
      .update({ estado: "fallido", error_mensaje: msg })
      .eq("proveedor", "shopify")
      .eq("evento_id", eventoId);
    return new Response(JSON.stringify({ error: msg }), { status: 500 });
  }
});
