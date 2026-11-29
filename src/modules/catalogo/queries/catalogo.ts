import "server-only";
import { createClient } from "@/lib/supabase/server";
import { hasPermission, type AppContext } from "@/lib/auth/context";

export async function listarArticulos(
  ctx: AppContext,
  params: { q?: string; tipo?: string; page?: number; pageSize?: number },
) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = params.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const puedeVerCostes = hasPermission(ctx, "catalogo", "ver_costes");

  let query = supabase
    .from("articulos")
    .select("*", { count: "exact" })
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("referencia", { ascending: true })
    .range(from, to);

  if (params.q?.trim()) {
    const term = `%${params.q.trim()}%`;
    query = query.or(`referencia.ilike.${term},nombre.ilike.${term}`);
  }
  if (
    params.tipo &&
    ["compraventa", "ensamblado", "componente", "servicio"].includes(params.tipo)
  ) {
    query = query.eq(
      "tipo",
      params.tipo as "compraventa" | "ensamblado" | "componente" | "servicio",
    );
  }

  const [artRes, catRes, ivaRes, costesRes] = await Promise.all([
    query,
    supabase
      .from("categorias")
      .select("id, nombre")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null),
    supabase
      .from("impuestos")
      .select("id, nombre, porcentaje")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("tipo", "iva")
      .eq("activo", true)
      .is("eliminado_en", null),
    puedeVerCostes
      ? supabase
          .from("articulos_costes")
          .select("*")
          .eq("organizacion_id", ctx.organizacion.id)
          .is("variante_id", null)
          .is("eliminado_en", null)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (artRes.error) throw new Error(artRes.error.message);

  const costesMap = new Map(
    (costesRes.data ?? []).map((c) => [c.articulo_id, c]),
  );

  return {
    items: (artRes.data ?? []).map((a) => ({
      ...a,
      coste: costesMap.get(a.id) ?? null,
    })),
    total: artRes.count ?? 0,
    page,
    pageSize,
    categorias: catRes.data ?? [],
    ivas: ivaRes.data ?? [],
    puedeVerCostes,
  };
}

export async function obtenerArticuloDetalle(ctx: AppContext, articuloId: string) {
  const supabase = await createClient();
  const puedeVerCostes = hasPermission(ctx, "catalogo", "ver_costes");

  const [artRes, varRes, escRes, todosArtRes, dondeRes, costesRes] =
    await Promise.all([
      supabase
        .from("articulos")
        .select("*")
        .eq("id", articuloId)
        .eq("organizacion_id", ctx.organizacion.id)
        .is("eliminado_en", null)
        .maybeSingle(),
      supabase
        .from("articulos_variantes")
        .select("*")
        .eq("articulo_id", articuloId)
        .is("eliminado_en", null)
        .order("sku", { ascending: true }),
      supabase
        .from("escandallos")
        .select("*")
        .eq("articulo_id", articuloId)
        .is("eliminado_en", null)
        .order("version", { ascending: false }),
      supabase
        .from("articulos")
        .select("id, referencia, nombre, tipo, unidad")
        .eq("organizacion_id", ctx.organizacion.id)
        .neq("id", articuloId)
        .is("eliminado_en", null)
        .order("referencia", { ascending: true }),
      supabase.rpc("fn_donde_se_usa", { p_articulo_id: articuloId }),
      puedeVerCostes
        ? supabase
            .from("articulos_costes")
            .select("*")
            .eq("articulo_id", articuloId)
            .is("eliminado_en", null)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (!artRes.data) return null;

  const escandallos = escRes.data ?? [];
  const escActivo =
    escandallos.find((e) => e.estado === "vigente") ?? escandallos[0] ?? null;

  let lineas: Array<{
    id: string;
    componente_articulo_id: string;
    cantidad: number;
    unidad: string;
    merma_pct: number;
    opcional: boolean;
  }> = [];
  let operaciones: Array<{
    id: string;
    nombre: string;
    tiempo_minutos: number;
    coste_hora: number;
  }> = [];
  let explosion: Array<{
    nivel: number;
    componente_articulo_id: string;
    referencia: string;
    nombre: string;
    tipo: string;
    unidad: string;
    cantidad_neta: number;
    cantidad_con_merma: number;
    es_hoja: boolean;
  }> = [];

  if (escActivo) {
    const [linRes, opRes, expRes] = await Promise.all([
      supabase
        .from("escandallo_lineas")
        .select("id, componente_articulo_id, cantidad, unidad, merma_pct, opcional")
        .eq("escandallo_id", escActivo.id)
        .is("eliminado_en", null)
        .order("orden", { ascending: true }),
      supabase
        .from("escandallo_operaciones")
        .select("id, nombre, tiempo_minutos, coste_hora")
        .eq("escandallo_id", escActivo.id)
        .is("eliminado_en", null)
        .order("orden", { ascending: true }),
      supabase.rpc("fn_explotar_escandallo", {
        p_escandallo_id: escActivo.id,
        p_cantidad: 1,
      }),
    ]);
    lineas = linRes.data ?? [];
    operaciones = opRes.data ?? [];
    explosion = expRes.data ?? [];
  }

  return {
    articulo: artRes.data,
    variantes: varRes.data ?? [],
    costeBase:
      (costesRes.data ?? []).find((c) => c.variante_id === null) ?? null,
    escandallos,
    escandalloActivo: escActivo,
    lineas,
    operaciones,
    explosion,
    dondeSeUsa: dondeRes.data ?? [],
    componentesDisponibles: todosArtRes.data ?? [],
    puedeVerCostes,
    puedeEditar: hasPermission(ctx, "catalogo", "editar"),
  };
}
