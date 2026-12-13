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

    // Presupuestos, pedidos y albaranes reciben numeración YYYY-01000 al crearse.
    // Las facturas (factura, rectificativa, simplificada) reservan su número al emitirse.
    let serieId: string | null = null;
    let numero: number | null = null;
    let codigoFormateado: string | null = null;

    if (
      input.tipo === "presupuesto" ||
      input.tipo === "pedido" ||
      input.tipo === "albaran"
    ) {
      const ejercicio =
        Number(input.fecha_emision.slice(0, 4)) || new Date().getFullYear();

      const { data: existingSerie } = await supabase
        .from("series_numeracion")
        .select("id")
        .eq("emisor_id", ctx.emisorActivo.id)
        .eq("tipo_documento", input.tipo)
        .eq("ejercicio", ejercicio)
        .eq("activa", true)
        .is("eliminado_en", null)
        .order("por_defecto", { ascending: false })
        .order("creado_en", { ascending: true })
        .limit(1)
        .maybeSingle();

      serieId = existingSerie?.id ?? null;

      if (!serieId) {
        const { data: createdSerie } = await supabase
          .from("series_numeracion")
          .insert({
            organizacion_id: ctx.organizacion.id,
            emisor_id: ctx.emisorActivo.id,
            tipo_documento: input.tipo,
            codigo: input.tipo.slice(0, 3).toUpperCase(),
            nombre: `${input.tipo.charAt(0).toUpperCase()}${input.tipo.slice(1)} ${ejercicio}`,
            prefijo: `${ejercicio}-`,
            ejercicio,
            siguiente_numero: 1000,
            digitos: 5,
            por_defecto: true,
            activa: true,
          })
          .select("id")
          .single();
        serieId = createdSerie?.id ?? null;
      }

      if (serieId) {
        const { data: reserved } = await supabase.rpc("fn_reservar_numero", {
          p_serie_id: serieId,
        });
        const first = reserved?.[0];
        if (first) {
          numero = first.numero;
          codigoFormateado = first.codigo_formateado;
        }
      }
    }

    const { data, error } = await supabase
      .from("documentos_venta")
      .insert({
        organizacion_id: ctx.organizacion.id,
        emisor_id: ctx.emisorActivo.id,
        cliente_id: input.cliente_id || null,
        tipo: input.tipo,
        serie_id: serieId,
        numero,
        codigo_formateado: codigoFormateado,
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
  schema: z.object({ linea_id: z.string().trim().min(1, "ID obligatorio"), documento_id: z.string().trim().min(1, "ID obligatorio") }),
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

const guardarLineasDocumentoSchema = z.object({
  documento_id: z.string().trim().min(1, "ID obligatorio"),
  lineas: z.array(
    z.object({
      id: z.string().trim().min(1).optional(),
      articulo_id: z.string().trim().min(1).optional().nullable(),
      referencia: z.string().trim().optional().nullable(),
      descripcion: z.string().trim().min(1, "Descripción obligatoria"),
      cantidad: z.coerce.number().positive("Cantidad mayor que 0"),
      unidad: z.string().trim().min(1).default("ud"),
      precio_unitario: z.coerce.number().min(0),
      descuento_pct: z.coerce.number().min(0).max(100).default(0),
      iva_pct: z.coerce.number().min(0).max(100).default(21),
      recargo_pct: z.coerce.number().min(0).max(100).default(0),
      orden: z.coerce.number().int().min(0).default(0),
    }),
  ),
});

export const guardarLineasDocumento = createAction({
  schema: guardarLineasDocumentoSchema,
  permission: { modulo: "ventas", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();

    const { data: existing } = await supabase
      .from("documento_lineas")
      .select("id")
      .eq("documento_id", input.documento_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null);

    const keepIds = new Set(
      input.lineas.map((l) => l.id).filter((id): id is string => Boolean(id)),
    );
    const removeIds = (existing ?? [])
      .map((l) => l.id)
      .filter((id) => !keepIds.has(id));

    if (removeIds.length > 0) {
      const { error } = await supabase
        .from("documento_lineas")
        .delete()
        .in("id", removeIds)
        .eq("documento_id", input.documento_id)
        .eq("organizacion_id", ctx.organizacion.id);
      if (error) throw new Error(error.message);
    }

    for (const l of input.lineas) {
      if (l.id) {
        const { error } = await supabase
          .from("documento_lineas")
          .update({
            articulo_id: l.articulo_id || null,
            referencia: l.referencia || null,
            descripcion: l.descripcion,
            cantidad: l.cantidad,
            unidad: l.unidad,
            precio_unitario: l.precio_unitario,
            descuento_pct: l.descuento_pct,
            iva_pct: l.iva_pct,
            recargo_pct: l.recargo_pct,
            orden: l.orden,
          })
          .eq("id", l.id)
          .eq("documento_id", input.documento_id)
          .eq("organizacion_id", ctx.organizacion.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("documento_lineas").insert({
          organizacion_id: ctx.organizacion.id,
          documento_id: input.documento_id,
          articulo_id: l.articulo_id || null,
          referencia: l.referencia || null,
          descripcion: l.descripcion,
          cantidad: l.cantidad,
          unidad: l.unidad,
          precio_unitario: l.precio_unitario,
          descuento_pct: l.descuento_pct,
          iva_pct: l.iva_pct,
          recargo_pct: l.recargo_pct,
          es_opcional: false,
          orden: l.orden,
        });
        if (error) throw new Error(error.message);
      }
    }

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

export const eliminarDocumentoVenta = createAction({
  schema: docIdSchema,
  permission: { modulo: "ventas", accion: "borrar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data: doc, error: fetchErr } = await supabase
      .from("documentos_venta")
      .select("id, tipo, estado, codigo_formateado")
      .eq("id", input.documento_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .maybeSingle();

    if (fetchErr || !doc) {
      throw new Error("Documento no encontrado");
    }

    if (
      doc.tipo !== "presupuesto" &&
      doc.tipo !== "pedido" &&
      doc.tipo !== "albaran"
    ) {
      throw new Error(
        "Solo se pueden eliminar presupuestos, pedidos y albaranes. Las facturas no se pueden eliminar.",
      );
    }

    const { data: deleted, error: delErr } = await supabase
      .from("documentos_venta")
      .delete()
      .eq("id", input.documento_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .select("id");

    if (delErr) {
      if (delErr.code === "23503") {
        throw new Error(
          "No se puede eliminar este documento porque tiene otros documentos o movimientos vinculados.",
        );
      }
      throw new Error(delErr.message);
    }

    if (!deleted || deleted.length === 0) {
      const { error: softErr } = await supabase
        .from("documentos_venta")
        .update({ eliminado_en: new Date().toISOString() })
        .eq("id", input.documento_id)
        .eq("organizacion_id", ctx.organizacion.id);
      if (softErr) throw new Error(softErr.message);
    }

    revalidatePath("/ventas");
    return { id: input.documento_id };
  },
});
