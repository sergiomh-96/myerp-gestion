"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import {
  convertirDocumentoSchema,
  crearDocumentoSchema,
  docIdSchema,
  lineaDocumentoSchema,
} from "@/modules/ventas/schemas/ventas";

export const crearDocumentoVenta = createAction({
  schema: crearDocumentoSchema,
  permission: { modulo: "ventas", accion: "crear" },
  handler: async (input, ctx) => {
    if (!ctx.emisorActivo) {
      throw new Error("Crea y selecciona un emisor antes de crear documentos");
    }
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("documentos_venta")
      .insert({
        organizacion_id: ctx.organizacion.id,
        emisor_id: ctx.emisorActivo.id,
        cliente_id: input.cliente_id || null,
        tipo: input.tipo,
        fecha_emision: input.fecha_emision,
        regimen_fiscal: input.regimen_fiscal,
        aplica_irpf: input.aplica_irpf,
        irpf_pct: input.aplica_irpf ? input.irpf_pct : 0,
        observaciones: input.observaciones || null,
      })
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message ?? "No se pudo crear el documento");
    revalidatePath("/ventas");
    return data;
  },
});

export const anadirLineaDocumento = createAction({
  schema: lineaDocumentoSchema,
  permission: { modulo: "ventas", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase.from("documento_lineas").insert({
      organizacion_id: ctx.organizacion.id,
      documento_id: input.documento_id,
      articulo_id: input.articulo_id || null,
      descripcion: input.descripcion,
      cantidad: input.cantidad,
      unidad: input.unidad,
      precio_unitario: input.precio_unitario,
      descuento_pct: input.descuento_pct,
      iva_pct: input.iva_pct,
      recargo_pct: input.recargo_pct,
      es_opcional: input.es_opcional,
    });
    if (error) throw new Error(error.message);

    const { error: calcErr } = await supabase.rpc("fn_calcular_documento", {
      p_documento_id: input.documento_id,
    });
    if (calcErr) throw new Error(calcErr.message);

    revalidatePath(`/ventas/${input.documento_id}`);
    revalidatePath("/ventas");
    return { ok: true };
  },
});

export const eliminarLineaDocumento = createAction({
  schema: z.object({ linea_id: z.string().uuid(), documento_id: z.string().uuid() }),
  permission: { modulo: "ventas", accion: "editar" },
  handler: async (input) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("documento_lineas")
      .delete()
      .eq("id", input.linea_id);
    if (error) throw new Error(error.message);

    const { error: calcErr } = await supabase.rpc("fn_calcular_documento", {
      p_documento_id: input.documento_id,
    });
    if (calcErr) throw new Error(calcErr.message);

    revalidatePath(`/ventas/${input.documento_id}`);
    revalidatePath("/ventas");
    return { ok: true };
  },
});

export const emitirFactura = createAction({
  schema: docIdSchema,
  permission: { modulo: "facturacion", accion: "emitir" },
  handler: async (input) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_emitir_factura", {
      p_documento_id: input.documento_id,
    });
    if (error) throw new Error(error.message);
    revalidatePath(`/ventas/${input.documento_id}`);
    revalidatePath("/ventas");
    revalidatePath("/finanzas");
    return data;
  },
});

export const convertirDocumento = createAction({
  schema: convertirDocumentoSchema,
  permission: { modulo: "ventas", accion: "aprobar" },
  handler: async (input) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_convertir_documento", {
      p_origen_id: input.origen_id,
      p_tipo_destino: input.tipo_destino,
    });
    if (error || !data) throw new Error(error?.message ?? "No se pudo convertir");
    revalidatePath("/ventas");
    return { nuevoDocumentoId: data };
  },
});
