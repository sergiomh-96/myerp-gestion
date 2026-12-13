import "server-only";
import { createClient } from "@/lib/supabase/server";
import { hasPermission, type AppContext } from "@/lib/auth/context";
import type { Enums } from "@/types/database.types";

export async function listarDocumentosVenta(
  ctx: AppContext,
  params: { q?: string; tipo?: string; page?: number; pageSize?: number },
) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = params.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("documentos_venta")
    .select("*", { count: "exact" })
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("fecha_emision", { ascending: false })
    .order("creado_en", { ascending: false })
    .range(from, to);

  if (ctx.emisorActivo) {
    query = query.eq("emisor_id", ctx.emisorActivo.id);
  }
  if (
    params.tipo &&
    [
      "presupuesto",
      "pedido",
      "albaran",
      "factura",
      "rectificativa",
      "simplificada",
    ].includes(params.tipo)
  ) {
    query = query.eq("tipo", params.tipo as Enums<"tipo_documento_venta">);
  }
  if (params.q?.trim()) {
    const term = `%${params.q.trim()}%`;
    query = query.or(`codigo_formateado.ilike.${term},observaciones.ilike.${term}`);
  }

  const [docsRes, clientesRes] = await Promise.all([
    query,
    supabase
      .from("clientes")
      .select("id, nombre, nombre_comercial, nif, telefono")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("nombre", { ascending: true }),
  ]);

  if (docsRes.error) throw new Error(docsRes.error.message);

  const cliMap = new Map((clientesRes.data ?? []).map((c) => [c.id, c]));

  return {
    items: (docsRes.data ?? []).map((d) => ({
      ...d,
      cliente: d.cliente_id ? (cliMap.get(d.cliente_id) ?? null) : null,
    })),
    total: docsRes.count ?? 0,
    page,
    pageSize,
    clientes: clientesRes.data ?? [],
  };
}

export async function obtenerDocumentoDetalle(ctx: AppContext, id: string) {
  const supabase = await createClient();
  const [docRes, lineasRes, impRes, regRes, artRes] = await Promise.all([
    supabase
      .from("documentos_venta")
      .select("*")
      .eq("id", id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .maybeSingle(),
    supabase
      .from("documento_lineas")
      .select("*")
      .eq("documento_id", id)
      .is("eliminado_en", null)
      .order("orden", { ascending: true })
      .order("creado_en", { ascending: true }),
    supabase
      .from("documento_impuestos")
      .select("*")
      .eq("documento_id", id)
      .order("iva_pct", { ascending: false }),
    supabase
      .from("registros_facturacion")
      .select("*")
      .eq("documento_id", id)
      .maybeSingle(),
    supabase
      .from("articulos")
      .select("id, referencia, nombre, precio_venta, unidad")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("activo", true)
      .is("eliminado_en", null)
      .order("referencia", { ascending: true }),
  ]);

  if (!docRes.data) return null;

  const puedeVerCostes = hasPermission(ctx, "catalogo", "ver_costes");
  const cargarCostes = puedeVerCostes && docRes.data.tipo === "presupuesto";

  const [clienteRes, emisorRes, costesRes, provCostesRes] = await Promise.all([
    docRes.data.cliente_id
      ? supabase
          .from("clientes")
          .select("id, nombre, nif, email, telefono")
          .eq("id", docRes.data.cliente_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("emisores")
      .select("*")
      .eq("id", docRes.data.emisor_id)
      .maybeSingle(),
    cargarCostes
      ? supabase
          .from("articulos_costes")
          .select("articulo_id, coste_compra, coste_escandallo")
          .eq("organizacion_id", ctx.organizacion.id)
          .is("variante_id", null)
          .is("eliminado_en", null)
      : Promise.resolve({ data: [] }),
    cargarCostes
      ? supabase
          .from("articulos_proveedores")
          .select("articulo_id, coste")
          .eq("organizacion_id", ctx.organizacion.id)
          .is("eliminado_en", null)
      : Promise.resolve({ data: [] }),
  ]);

  const baseCosteMap = new Map<string, number>();
  for (const c of costesRes.data ?? []) {
    const val =
      c.coste_escandallo != null
        ? Number(c.coste_escandallo)
        : Number(c.coste_compra ?? 0);
    baseCosteMap.set(c.articulo_id, val);
  }
  const maxProvCosteMap = new Map<string, number>();
  for (const p of provCostesRes.data ?? []) {
    const val = Number(p.coste || 0);
    if (val > 0) {
      const prev = maxProvCosteMap.get(p.articulo_id) ?? 0;
      if (val > prev) maxProvCosteMap.set(p.articulo_id, val);
    }
  }
  const costePorArticulo = new Map<string, number>();
  for (const a of artRes.data ?? []) {
    const maxProv = maxProvCosteMap.get(a.id) ?? 0;
    const efectivo = maxProv > 0 ? maxProv : (baseCosteMap.get(a.id) ?? 0);
    costePorArticulo.set(a.id, efectivo);
  }

  let emisorLogoUrl: string | null = null;
  if (emisorRes.data?.logo_path) {
    const { data: signed } = await supabase.storage
      .from("logos")
      .createSignedUrl(emisorRes.data.logo_path, 3600);
    emisorLogoUrl = signed?.signedUrl ?? null;
  }

  return {
    documento: docRes.data,
    lineas: lineasRes.data ?? [],
    impuestos: impRes.data ?? [],
    registroFacturacion: regRes.data ?? null,
    cliente: clienteRes.data ?? null,
    emisor: emisorRes.data ?? null,
    emisorLogoUrl,
    articulos: (artRes.data ?? []).map((a) => ({
      ...a,
      coste_unitario: cargarCostes ? (costePorArticulo.get(a.id) ?? 0) : undefined,
    })),
    puedeVerCostes,
  };
}
