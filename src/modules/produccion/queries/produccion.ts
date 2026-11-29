import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/lib/auth/context";

export async function obtenerResumenProduccion(ctx: AppContext) {
  const supabase = await createClient();
  const [ofRes, escRes, artRes, almRes] = await Promise.all([
    supabase
      .from("ordenes_fabricacion")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("creado_en", { ascending: false }),
    supabase
      .from("escandallos")
      .select("id, articulo_id, version, estado")
      .eq("organizacion_id", ctx.organizacion.id)
      .in("estado", ["vigente", "borrador"])
      .is("eliminado_en", null),
    supabase
      .from("articulos")
      .select("id, referencia, nombre, tipo")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("referencia", { ascending: true }),
    supabase
      .from("almacenes")
      .select("id, codigo, nombre")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("activo", true)
      .is("eliminado_en", null),
  ]);

  return {
    ordenes: ofRes.data ?? [],
    escandallos: escRes.data ?? [],
    articulos: artRes.data ?? [],
    almacenes: almRes.data ?? [],
  };
}
