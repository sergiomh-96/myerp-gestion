"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import {
  ordenFabricacionSchema,
  terminarOfSchema,
} from "@/modules/produccion/schemas/produccion";

export const crearOrdenFabricacion = createAction({
  schema: ordenFabricacionSchema,
  permission: { modulo: "produccion", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("ordenes_fabricacion")
      .insert({
        organizacion_id: ctx.organizacion.id,
        codigo: input.codigo,
        articulo_id: input.articulo_id,
        escandallo_id: input.escandallo_id,
        cantidad: input.cantidad,
        almacen_origen_id: input.almacen_origen_id,
        almacen_destino_id: input.almacen_destino_id,
        fecha_prevista: input.fecha_prevista || null,
        notas: input.notas || null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/produccion");
    return data;
  },
});

export const terminarOrdenFabricacion = createAction({
  schema: terminarOfSchema,
  permission: { modulo: "produccion", accion: "aprobar" },
  handler: async (input) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_terminar_orden_fabricacion", {
      p_of_id: input.of_id,
      p_codigo_lote_salida: input.codigo_lote_salida,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/produccion");
    revalidatePath("/stock");
    return { loteSalidaId: data };
  },
});
