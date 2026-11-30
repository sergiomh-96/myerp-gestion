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

  const itemsRaw = artRes.data ?? [];
  const paths = itemsRaw
    .map((a) => a.imagen_path)
    .filter((p): p is string => Boolean(p));

  const urlByPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("products_images")
      .createSignedUrls(paths, 3600);
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urlByPath.set(s.path, s.signedUrl);
    }
  }

  return {
    items: itemsRaw.map((a) => ({
      ...a,
      coste: costesMap.get(a.id) ?? null,
      imagenUrl: a.imagen_path ? (urlByPath.get(a.imagen_path) ?? null) : null,
    })),
    total: artRes.count ?? 0,
    page,
    pageSize,
    categorias: catRes.data ?? [],
    ivas: ivaRes.data ?? [],
    puedeVerCostes,
  };
}

export async function obtenerArticuloDetalle(
  ctx: AppContext,
  articuloId: string,
  escandalloId?: string,
) {
  const supabase = await createClient();
  const puedeVerCostes = hasPermission(ctx, "catalogo", "ver_costes");

  const [artRes, varRes, escRes, todosArtRes, dondeRes, costesRes, todosCostesRes] =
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
        .select("id, referencia, nombre, descripcion, tipo, unidad")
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
      puedeVerCostes
        ? supabase
            .from("articulos_costes")
            .select("articulo_id, coste_compra, coste_escandallo")
            .eq("organizacion_id", ctx.organizacion.id)
            .is("variante_id", null)
            .is("eliminado_en", null)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (!artRes.data) return null;

  const escandallos = escRes.data ?? [];
  const escActivo =
    (escandalloId ? escandallos.find((e) => e.id === escandalloId) : null) ??
    escandallos.find((e) => e.estado === "vigente") ??
    escandallos[0] ??
    null;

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

  let imagenUrl: string | null = null;
  if (artRes.data.imagen_path) {
    const { data: signed } = await supabase.storage
      .from("products_images")
      .createSignedUrl(artRes.data.imagen_path, 3600);
    imagenUrl = signed?.signedUrl ?? null;
  }

  const costePorArticulo = new Map<string, number>();
  for (const c of todosCostesRes.data ?? []) {
    costePorArticulo.set(
      c.articulo_id,
      Number(c.coste_compra ?? c.coste_escandallo ?? 0),
    );
  }

  return {
    articulo: artRes.data,
    imagenUrl,
    variantes: varRes.data ?? [],
    costeBase:
      (costesRes.data ?? []).find((c) => c.variante_id === null) ?? null,
    escandallos,
    escandalloActivo: escActivo,
    lineas,
    operaciones,
    explosion,
    dondeSeUsa: dondeRes.data ?? [],
    componentesDisponibles: (todosArtRes.data ?? []).map((a) => ({
      ...a,
      coste_compra: costePorArticulo.get(a.id) ?? 0,
    })),
    puedeVerCostes,
    puedeEditar: hasPermission(ctx, "catalogo", "editar"),
  };
}
