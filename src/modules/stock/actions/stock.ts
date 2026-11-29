"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import {
  almacenSchema,
  movimientoStockSchema,
  traspasoStockSchema,
  trazabilidadQuerySchema,
} from "@/modules/stock/schemas/stock";

export const crearAlmacen = createAction({
  schema: almacenSchema,
  permission: { modulo: "stock", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("almacenes")
      .insert({
        organizacion_id: ctx.organizacion.id,
        codigo: input.codigo,
        nombre: input.nombre,
        tipo: input.tipo,
        direccion: input.direccion || null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/stock");
    return data;
  },
});

export const registrarMovimientoStock = createAction({
  schema: movimientoStockSchema,
  permission: { modulo: "stock", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    let loteId: string | null = null;

    if (input.lote_codigo?.trim()) {
      const code = input.lote_codigo.trim().toUpperCase();
      const { data: existing } = await supabase
        .from("lotes")
        .select("id")
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("articulo_id", input.articulo_id)
        .eq("codigo", code)
        .maybeSingle();

      if (existing) {
        loteId = existing.id;
      } else {
        const { data: created, error: loteErr } = await supabase
          .from("lotes")
          .insert({
            organizacion_id: ctx.organizacion.id,
            articulo_id: input.articulo_id,
            codigo: code,
          })
          .select("id")
          .single();
        if (loteErr) throw new Error(loteErr.message);
        loteId = created.id;
      }
    }

    const { data, error } = await supabase
      .from("movimientos_stock")
      .insert({
        organizacion_id: ctx.organizacion.id,
        articulo_id: input.articulo_id,
        almacen_id: input.almacen_id,
        lote_id: loteId,
        cantidad: input.cantidad,
        coste_unitario: input.coste_unitario,
        tipo: input.tipo,
        notas: input.notas || null,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    revalidatePath("/stock");
    return data;
  },
});

export const realizarTraspasoStock = createAction({
  schema: traspasoStockSchema,
  permission: { modulo: "stock", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase.rpc("fn_traspaso_stock", {
      p_organizacion_id: ctx.organizacion.id,
      p_articulo_id: input.articulo_id,
      p_almacen_origen_id: input.almacen_origen_id,
      p_almacen_dest_id: input.almacen_dest_id,
      p_cantidad: input.cantidad,
      p_notas: input.notas || null,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/stock");
    return { ok: true };
  },
});

export const consultarTrazabilidadLote = createAction({
  schema: trazabilidadQuerySchema,
  permission: { modulo: "stock", accion: "ver" },
  handler: async (input) => {
    const supabase = await createClient();
    const [atrasRes, delanteRes] = await Promise.all([
      supabase.rpc("fn_trazabilidad_hacia_atras", { p_lote_id: input.lote_id }),
      supabase.rpc("fn_trazabilidad_hacia_delante", {
        p_lote_componente_id: input.lote_id,
      }),
    ]);
    if (atrasRes.error) throw new Error(atrasRes.error.message);
    if (delanteRes.error) throw new Error(delanteRes.error.message);
    return {
      haciaAtras: atrasRes.data ?? [],
      haciaDelante: delanteRes.data ?? [],
    };
  },
});
