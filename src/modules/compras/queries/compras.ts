import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/lib/auth/context";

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
