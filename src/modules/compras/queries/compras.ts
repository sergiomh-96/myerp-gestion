import "server-only";
import { createClient } from "@/lib/supabase/server";
import { hasPermission, type AppContext } from "@/lib/auth/context";

export async function obtenerResumenCompras(ctx: AppContext) {
  const supabase = await createClient();
  const [pedRes, provRes, almRes, artRes, repRes] = await Promise.all([
    supabase
      .from("pedidos_compra")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("creado_en", { ascending: false }),
    supabase
      .from("proveedores")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("nombre", { ascending: true }),
    supabase
      .from("almacenes")
      .select("id, codigo, nombre")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("activo", true)
      .is("eliminado_en", null),
    supabase
      .from("articulos")
      .select("id, referencia, nombre")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("controla_stock", true)
      .is("eliminado_en", null)
      .order("referencia", { ascending: true }),
    supabase.rpc("fn_reposicion_sugerida", {
      p_organizacion_id: ctx.organizacion.id,
    }),
  ]);

  return {
    pedidos: pedRes.data ?? [],
    proveedores: provRes.data ?? [],
    almacenes: almRes.data ?? [],
    articulos: artRes.data ?? [],
    reposicion: repRes.data ?? [],
  };
}

export async function listarProveedores(
  ctx: AppContext,
  params: { q?: string; estado?: string; page?: number; pageSize?: number },
) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = params.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("proveedores")
    .select("*", { count: "exact" })
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("creado_en", { ascending: false })
    .range(from, to);

  if (params.q?.trim()) {
    const term = `%${params.q.trim()}%`;
    query = query.or(
      `nombre.ilike.${term},nif.ilike.${term},email.ilike.${term},telefono.ilike.${term},provincia.ilike.${term}`,
    );
  }

  if (params.estado === "activo") {
    query = query.eq("activo", true);
  } else if (params.estado === "inactivo") {
    query = query.eq("activo", false);
  }

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);

  return {
    items: data ?? [],
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function obtenerProveedorDetalle(
  ctx: AppContext,
  proveedorId: string,
) {
  const supabase = await createClient();
  const puedeVerCostes = hasPermission(ctx, "catalogo", "ver_costes");
  const [provRes, contRes, pedRes, artProvRes, artDispRes] = await Promise.all([
    supabase
      .from("proveedores")
      .select("*")
      .eq("id", proveedorId)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .maybeSingle(),
    supabase
      .from("proveedores_contactos")
      .select("*")
      .eq("proveedor_id", proveedorId)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("es_principal", { ascending: false })
      .order("creado_en", { ascending: true }),
    supabase
      .from("pedidos_compra")
      .select("*")
      .eq("proveedor_id", proveedorId)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("creado_en", { ascending: false }),
    puedeVerCostes
      ? supabase
          .from("articulos_proveedores")
          .select("*")
          .eq("proveedor_id", proveedorId)
          .eq("organizacion_id", ctx.organizacion.id)
          .is("eliminado_en", null)
          .order("creado_en", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("articulos")
      .select("id, referencia, nombre")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("referencia", { ascending: true }),
  ]);

  if (!provRes.data) return null;

  return {
    proveedor: provRes.data,
    contactos: contRes.data ?? [],
    pedidos: pedRes.data ?? [],
    articulosProveedor: artProvRes.data ?? [],
    articulosDisponibles: artDispRes.data ?? [],
    puedeVerCostes,
  };
}
