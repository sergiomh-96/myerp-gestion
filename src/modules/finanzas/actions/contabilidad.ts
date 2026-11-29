"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";

export const generarAsientosPendientes = createAction({
  schema: z.object({}),
  permission: { modulo: "finanzas", accion: "crear" },
  handler: async (_input, ctx) => {
    if (!ctx.emisorActivo) {
      throw new Error("Selecciona un emisor activo");
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_generar_asientos_retroactivos", {
      p_organizacion_id: ctx.organizacion.id,
      p_emisor_id: ctx.emisorActivo.id,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/finanzas/contabilidad");
    return { contabilizados: data ?? 0 };
  },
});
