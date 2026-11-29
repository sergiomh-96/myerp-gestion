import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/lib/auth/context";

export async function obtenerResumenStock(ctx: AppContext) {
  const supabase = await createClient();
  const [almRes, exRes, movRes, lotesRes, artRes] = await Promise.all([
    supabase
      .from("almacenes")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("codigo", { ascending: true }),
    supabase
      .from("existencias")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .order("actualizado_en", { ascending: false }),
    supabase
      .from("movimientos_stock")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .order("creado_en", { ascending: false })
      .limit(50),
    supabase
      .from("lotes")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .order("creado_en", { ascending: false })
      .limit(50),
    supabase
      .from("articulos")
      .select("id, referencia, nombre, unidad, traza")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("controla_stock", true)
      .is("eliminado_en", null)
      .order("referencia", { ascending: true }),
  ]);

  return {
    almacenes: almRes.data ?? [],
    existencias: exRes.data ?? [],
    movimientos: movRes.data ?? [],
    lotes: lotesRes.data ?? [],
    articulos: artRes.data ?? [],
  };
}
