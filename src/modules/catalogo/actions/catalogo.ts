"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getContexto, hasPermission } from "@/lib/auth/context";
import { createAction, type ActionResult } from "@/lib/actions/create-action";
import { parseCsv } from "@/lib/csv/parse";
import {
  articuloSchema,
  costeArticuloSchema,
  escandalloLineaSchema,
  escandalloOperacionSchema,
  escandalloSchema,
  importarArticulosCsvSchema,
  varianteSchema,
} from "@/modules/catalogo/schemas/catalogo";

export const guardarArticulo = createAction({
  schema: articuloSchema,
  permission: { modulo: "catalogo", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      referencia: input.referencia,
      referencia_proveedor: input.referencia_proveedor || null,
      nombre: input.nombre,
      descripcion: input.descripcion || null,
      tipo: input.tipo,
      uso_comercial: input.uso_comercial,
      categoria_id: input.categoria_id || null,
      unidad: input.unidad,
      precio_venta: input.precio_venta,
      iva_id: input.iva_id || null,
      controla_stock: input.tipo === "servicio" ? false : input.controla_stock,
      traza: input.traza,
      stock_minimo: input.stock_minimo,
      largo_cm: input.largo_cm ?? null,
      ancho_cm: input.ancho_cm ?? null,
      alto_cm: input.alto_cm ?? null,
      peso_kg: input.peso_kg ?? null,
      activo: input.activo,
    };

    const { data, error } = input.id
      ? await supabase
          .from("articulos")
          .update(payload)
          .eq("id", input.id)
          .eq("organizacion_id", ctx.organizacion.id)
          .select("*")
          .single()
      : await supabase.from("articulos").insert(payload).select("*").single();

    if (error || !data) throw new Error(error?.message ?? "Error guardando artículo");

    if (
      input.coste_compra !== undefined &&
      hasPermission(ctx, "catalogo", "ver_costes")
    ) {
      const { data: existingCoste } = await supabase
        .from("articulos_costes")
        .select("id")
        .eq("articulo_id", data.id)
        .is("variante_id", null)
        .is("eliminado_en", null)
        .maybeSingle();

      if (existingCoste) {
        await supabase
          .from("articulos_costes")
          .update({ coste_compra: input.coste_compra })
          .eq("id", existingCoste.id);
      } else {
        await supabase.from("articulos_costes").insert({
          organizacion_id: ctx.organizacion.id,
          articulo_id: data.id,
          variante_id: null,
          coste_compra: input.coste_compra,
        });
      }
    }

    revalidatePath("/catalogo");
    revalidatePath(`/catalogo/${data.id}`);
    return data;
  },
});

export const guardarVariante = createAction({
  schema: varianteSchema,
  permission: { modulo: "catalogo", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      articulo_id: input.articulo_id,
      sku: input.sku,
      nombre: input.nombre,
      codigo_barras: input.codigo_barras || null,
      atributos: input.atributos,
      precio_venta: input.precio_venta ?? null,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("articulos_variantes")
        .update(payload)
        .eq("id", input.id)
        .eq("articulo_id", input.articulo_id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath(`/catalogo/${input.articulo_id}`);
      return data;
    }

    const { data, error } = await supabase
      .from("articulos_variantes")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_id}`);
    return data;
  },
});

export const eliminarVariante = createAction({
  schema: z.object({
    id: z.string().trim().min(1, "ID obligatorio"),
    articulo_id: z.string().trim().min(1, "ID de artículo obligatorio"),
  }),
  permission: { modulo: "catalogo", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data: deleted, error } = await supabase
      .from("articulos_variantes")
      .delete()
      .eq("id", input.id)
      .eq("articulo_id", input.articulo_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .select("id");

    if (error || !deleted || deleted.length === 0) {
      const { error: softErr } = await supabase
        .from("articulos_variantes")
        .update({ eliminado_en: new Date().toISOString() })
        .eq("id", input.id)
        .eq("articulo_id", input.articulo_id)
        .eq("organizacion_id", ctx.organizacion.id);
      if (softErr) throw new Error(softErr.message);
    }

    revalidatePath(`/catalogo/${input.articulo_id}`);
    return { id: input.id };
  },
});

export const guardarCosteArticulo = createAction({
  schema: costeArticuloSchema,
  permission: { modulo: "catalogo", accion: "ver_costes" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const query = supabase
      .from("articulos_costes")
      .select("id")
      .eq("articulo_id", input.articulo_id)
      .is("eliminado_en", null);
    const { data: existing } = await (input.variante_id
      ? query.eq("variante_id", input.variante_id)
      : query.is("variante_id", null)
    ).maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("articulos_costes")
        .update({ coste_compra: input.coste_compra })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("articulos_costes").insert({
        organizacion_id: ctx.organizacion.id,
        articulo_id: input.articulo_id,
        variante_id: input.variante_id ?? null,
        coste_compra: input.coste_compra,
      });
      if (error) throw new Error(error.message);
    }

    revalidatePath(`/catalogo/${input.articulo_id}`);
    revalidatePath("/catalogo");
    return { ok: true };
  },
});

export const crearEscandallo = createAction({
  schema: escandalloSchema,
  permission: { modulo: "catalogo", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("escandallos")
      .insert({
        organizacion_id: ctx.organizacion.id,
        articulo_id: input.articulo_id,
        variante_id: input.variante_id || null,
        version: 1,
        estado: "borrador",
        cantidad_base: input.cantidad_base,
        coste_indirecto: input.coste_indirecto,
        notas: input.notas || null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_id}`);
    return data;
  },
});

export const anadirLineaEscandallo = createAction({
  schema: escandalloLineaSchema,
  permission: { modulo: "catalogo", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("escandallo_lineas")
      .insert({
        organizacion_id: ctx.organizacion.id,
        escandallo_id: input.escandallo_id,
        componente_articulo_id: input.componente_articulo_id,
        componente_variante_id: input.componente_variante_id || null,
        cantidad: input.cantidad,
        unidad: input.unidad,
        merma_pct: input.merma_pct,
        opcional: input.opcional,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_padre_id}`);
    return data;
  },
});

export const anadirOperacionEscandallo = createAction({
  schema: escandalloOperacionSchema,
  permission: { modulo: "catalogo", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("escandallo_operaciones")
      .insert({
        organizacion_id: ctx.organizacion.id,
        escandallo_id: input.escandallo_id,
        nombre: input.nombre,
        tiempo_minutos: input.tiempo_minutos,
        coste_hora: input.coste_hora,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_padre_id}`);
    return data;
  },
});

export const activarEscandallo = createAction({
  schema: z.object({
    escandallo_id: z.string().trim().min(1, "ID obligatorio"),
    articulo_id: z.string().trim().min(1, "ID obligatorio"),
  }),
  permission: { modulo: "catalogo", accion: "aprobar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    // Marcar vigente anterior como obsoleto
    await supabase
      .from("escandallos")
      .update({ estado: "obsoleto" })
      .eq("articulo_id", input.articulo_id)
      .eq("estado", "vigente")
      .eq("organizacion_id", ctx.organizacion.id);

    const { error } = await supabase
      .from("escandallos")
      .update({
        estado: "vigente",
        vigente_desde: new Date().toISOString().slice(0, 10),
      })
      .eq("id", input.escandallo_id)
      .eq("organizacion_id", ctx.organizacion.id);

    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_id}`);
    return { ok: true };
  },
});

export const recalcularCosteEscandallo = createAction({
  schema: z.object({
    escandallo_id: z.string().trim().min(1, "ID obligatorio"),
    articulo_id: z.string().trim().min(1, "ID obligatorio"),
  }),
  permission: { modulo: "catalogo", accion: "ver_costes" },
  handler: async (input) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_calcular_coste_escandallo", {
      p_escandallo_id: input.escandallo_id,
    });
    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_id}`);
    revalidatePath("/catalogo");
    return data?.[0] ?? null;
  },
});

export const crearNuevaVersionEscandallo = createAction({
  schema: z.object({
    escandallo_id: z.string().trim().min(1, "ID obligatorio"),
    articulo_id: z.string().trim().min(1, "ID obligatorio"),
  }),
  permission: { modulo: "catalogo", accion: "crear" },
  handler: async (input) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_nueva_version_escandallo", {
      p_escandallo_id: input.escandallo_id,
    });
    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_id}`);
    return { nuevoEscandalloId: data };
  },
});

const guardarEscandalloCompletoSchema = z.object({
  escandallo_id: z.string().trim().min(1, "ID de escandallo obligatorio"),
  articulo_id: z.string().trim().min(1, "ID de artículo obligatorio"),
  lineas: z.array(
    z.object({
      id: z.string().trim().min(1).optional(),
      componente_articulo_id: z.string().trim().min(1, "Componente obligatorio"),
      cantidad: z.coerce.number().positive("Cantidad mayor que 0"),
      unidad: z.string().trim().min(1).default("ud"),
      merma_pct: z.coerce.number().min(0).max(100).default(0),
      orden: z.coerce.number().int().min(0).default(0),
    }),
  ),
  operaciones: z.array(
    z.object({
      id: z.string().trim().min(1).optional(),
      nombre: z.string().trim().min(1, "Nombre de operación obligatorio"),
      tiempo_minutos: z.coerce.number().min(0).default(0),
      coste_hora: z.coerce.number().min(0).default(0),
      orden: z.coerce.number().int().min(0).default(0),
    }),
  ),
});

export const guardarEscandalloCompleto = createAction({
  schema: guardarEscandalloCompletoSchema,
  permission: { modulo: "catalogo", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();

    // 1) Sincronizar líneas de componentes
    const { data: existingLineas } = await supabase
      .from("escandallo_lineas")
      .select("id")
      .eq("escandallo_id", input.escandallo_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null);

    const keepLineaIds = new Set(
      input.lineas.map((l) => l.id).filter((id): id is string => Boolean(id)),
    );
    const removeLineaIds = (existingLineas ?? [])
      .map((l) => l.id)
      .filter((id) => !keepLineaIds.has(id));

    if (removeLineaIds.length > 0) {
      const { error } = await supabase
        .from("escandallo_lineas")
        .update({ eliminado_en: nowIso })
        .in("id", removeLineaIds)
        .eq("organizacion_id", ctx.organizacion.id);
      if (error) throw new Error(error.message);
    }

    for (const l of input.lineas) {
      if (l.id) {
        const { error } = await supabase
          .from("escandallo_lineas")
          .update({
            componente_articulo_id: l.componente_articulo_id,
            cantidad: l.cantidad,
            unidad: l.unidad,
            merma_pct: l.merma_pct,
            orden: l.orden,
          })
          .eq("id", l.id)
          .eq("escandallo_id", input.escandallo_id)
          .eq("organizacion_id", ctx.organizacion.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("escandallo_lineas").insert({
          organizacion_id: ctx.organizacion.id,
          escandallo_id: input.escandallo_id,
          componente_articulo_id: l.componente_articulo_id,
          cantidad: l.cantidad,
          unidad: l.unidad,
          merma_pct: l.merma_pct,
          opcional: false,
          orden: l.orden,
        });
        if (error) throw new Error(error.message);
      }
    }

    // 2) Sincronizar operaciones (mano de obra)
    const { data: existingOps } = await supabase
      .from("escandallo_operaciones")
      .select("id")
      .eq("escandallo_id", input.escandallo_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null);

    const keepOpIds = new Set(
      input.operaciones.map((o) => o.id).filter((id): id is string => Boolean(id)),
    );
    const removeOpIds = (existingOps ?? [])
      .map((o) => o.id)
      .filter((id) => !keepOpIds.has(id));

    if (removeOpIds.length > 0) {
      const { error } = await supabase
        .from("escandallo_operaciones")
        .update({ eliminado_en: nowIso })
        .in("id", removeOpIds)
        .eq("organizacion_id", ctx.organizacion.id);
      if (error) throw new Error(error.message);
    }

    for (const op of input.operaciones) {
      if (op.id) {
        const { error } = await supabase
          .from("escandallo_operaciones")
          .update({
            nombre: op.nombre,
            tiempo_minutos: op.tiempo_minutos,
            coste_hora: op.coste_hora,
            orden: op.orden,
          })
          .eq("id", op.id)
          .eq("escandallo_id", input.escandallo_id)
          .eq("organizacion_id", ctx.organizacion.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("escandallo_operaciones").insert({
          organizacion_id: ctx.organizacion.id,
          escandallo_id: input.escandallo_id,
          nombre: op.nombre,
          tiempo_minutos: op.tiempo_minutos,
          coste_hora: op.coste_hora,
          orden: op.orden,
        });
        if (error) throw new Error(error.message);
      }
    }

    // 3) Recalcular coste automáticamente si tiene permiso
    if (hasPermission(ctx, "catalogo", "ver_costes")) {
      await supabase.rpc("fn_calcular_coste_escandallo", {
        p_escandallo_id: input.escandallo_id,
      });
    }

    revalidatePath(`/catalogo/${input.articulo_id}`);
    revalidatePath("/catalogo");
    return { ok: true };
  },
});

export const eliminarVersionEscandallo = createAction({
  schema: z.object({
    escandallo_id: z.string().trim().min(1, "ID de escandallo obligatorio"),
    articulo_id: z.string().trim().min(1, "ID de artículo obligatorio"),
  }),
  permission: { modulo: "catalogo", accion: "borrar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("escandallos")
      .delete()
      .eq("id", input.escandallo_id)
      .eq("articulo_id", input.articulo_id)
      .eq("organizacion_id", ctx.organizacion.id);

    if (error) {
      if (error.code === "23503") {
        throw new Error(
          "No se puede eliminar esta versión del escandallo porque está vinculada a órdenes de producción.",
        );
      }
      throw new Error(error.message);
    }

    revalidatePath(`/catalogo/${input.articulo_id}`);
    revalidatePath("/catalogo");
    return { ok: true };
  },
});

export const importarArticulosCsv = createAction({
  schema: importarArticulosCsvSchema,
  permission: { modulo: "catalogo", accion: "crear" },
  handler: async (input, ctx) => {
    const { rows } = parseCsv(input.csvText);
    if (rows.length === 0) throw new Error("El archivo CSV está vacío");

    const supabase = await createClient();
    const puedeVerCostes = hasPermission(ctx, "catalogo", "ver_costes");
    const { data: ivas } = await supabase
      .from("impuestos")
      .select("id, porcentaje")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("tipo", "iva")
      .eq("activo", true)
      .is("eliminado_en", null);

    const ivaByPct = new Map<number, string>();
    for (const i of ivas ?? []) {
      ivaByPct.set(Number(i.porcentaje), i.id);
    }

    const validos: Array<{
      articulo: {
        organizacion_id: string;
        referencia: string;
        referencia_proveedor: string | null;
        nombre: string;
        descripcion: string | null;
        tipo: "compraventa" | "ensamblado" | "componente" | "servicio";
        uso_comercial: "compra" | "venta" | "ambos";
        unidad: string;
        precio_venta: number;
        traza: "ninguna" | "lote" | "serie";
        iva_id: string | null;
        controla_stock: boolean;
      };
      costeCompra: number | null;
    }> = [];
    const errores: string[] = [];

    rows.forEach((row, index) => {
      const rawTipo = (row["tipo"] ?? "compraventa").toLowerCase();
      const tipo = ["compraventa", "ensamblado", "componente", "servicio"].includes(
        rawTipo,
      )
        ? (rawTipo as "compraventa" | "ensamblado" | "componente" | "servicio")
        : "compraventa";

      const rawTraza = (row["traza"] || row["trazabilidad"] || "ninguna").toLowerCase();
      const traza = ["ninguna", "lote", "serie"].includes(rawTraza)
        ? (rawTraza as "ninguna" | "lote" | "serie")
        : "ninguna";

      const rawIva = (row["iva_pct"] || row["iva"] || "").replace(",", ".").replace("%", "").trim();
      const ivaId = rawIva ? (ivaByPct.get(Number(rawIva)) ?? null) : null;

      const rawCoste = (row["coste_compra"] || row["coste"] || "").replace(",", ".").trim();
      const costeCompra = rawCoste !== "" && !Number.isNaN(Number(rawCoste)) ? Number(rawCoste) : null;

      const rawUso = (row["uso_comercial"] || row["uso"] || "ambos").trim().toLowerCase();
      const usoComercial: "compra" | "venta" | "ambos" =
        rawUso === "compra" || rawUso.includes("compra") && !rawUso.includes("venta")
          ? "compra"
          : rawUso === "venta" || rawUso.includes("venta") && !rawUso.includes("compra")
            ? "venta"
            : "ambos";

      const parsed = articuloSchema.safeParse({
        referencia: row["referencia"] || row["sku"] || "",
        referencia_proveedor: row["referencia_proveedor"] || row["ref_proveedor"] || null,
        nombre: row["nombre"] || "",
        descripcion: row["descripcion"] || null,
        tipo,
        uso_comercial: usoComercial,
        unidad: row["unidad"] || "ud",
        precio_venta: Number((row["precio_venta"] || row["precio"] || "0").replace(",", ".")),
        traza,
        iva_id: ivaId,
      });
      if (!parsed.success) {
        errores.push(
          `Fila ${index + 2}: ${parsed.error.issues[0]?.message ?? "inválida"}`,
        );
      } else {
        validos.push({
          articulo: {
            organizacion_id: ctx.organizacion.id,
            referencia: parsed.data.referencia,
            referencia_proveedor: parsed.data.referencia_proveedor || null,
            nombre: parsed.data.nombre,
            descripcion: parsed.data.descripcion || null,
            tipo: parsed.data.tipo,
            uso_comercial: parsed.data.uso_comercial,
            unidad: parsed.data.unidad,
            precio_venta: parsed.data.precio_venta,
            traza: parsed.data.traza,
            iva_id: parsed.data.iva_id || null,
            controla_stock: parsed.data.tipo !== "servicio",
          },
          costeCompra,
        });
      }
    });

    if (validos.length > 0) {
      const { data: inserted, error } = await supabase
        .from("articulos")
        .insert(validos.map((v) => v.articulo))
        .select("id, referencia");
      if (error) throw new Error(error.message);

      if (puedeVerCostes && inserted && inserted.length > 0) {
        const costeByRef = new Map(
          validos
            .filter((v) => v.costeCompra !== null && v.costeCompra > 0)
            .map((v) => [v.articulo.referencia, v.costeCompra as number]),
        );
        const costesRows = inserted
          .filter((a) => costeByRef.has(a.referencia))
          .map((a) => ({
            organizacion_id: ctx.organizacion.id,
            articulo_id: a.id,
            variante_id: null,
            coste_compra: costeByRef.get(a.referencia) ?? 0,
          }));
        if (costesRows.length > 0) {
          await supabase.from("articulos_costes").insert(costesRows);
        }
      }
    }

    revalidatePath("/catalogo");
    return { importados: validos.length, errores };
  },
});

const PRODUCTS_IMAGES_BUCKET = "products_images";
const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB
const ALLOWED_IMAGE_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function subirImagenArticulo(
  formData: FormData,
): Promise<ActionResult<{ imagenPath: string }>> {
  const ctx = await getContexto();
  if (!ctx) return { success: false, error: "Sesión no válida" };
  if (!hasPermission(ctx, "catalogo", "editar")) {
    return { success: false, error: "No tienes permiso para editar artículos" };
  }

  const articuloId = String(formData.get("articulo_id") ?? "");
  const file = formData.get("file");

  if (!z.string().trim().min(1, "ID obligatorio").safeParse(articuloId).success) {
    return { success: false, error: "Artículo no válido" };
  }
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Selecciona una imagen" };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { success: false, error: "La imagen supera el máximo permitido de 1 MB" };
  }
  const ext = ALLOWED_IMAGE_MIME[file.type];
  if (!ext) {
    return {
      success: false,
      error: "Formato no soportado. Usa JPG, PNG o WebP",
    };
  }

  const supabase = await createClient();
  const { data: art } = await supabase
    .from("articulos")
    .select("id, imagen_path")
    .eq("id", articuloId)
    .eq("organizacion_id", ctx.organizacion.id)
    .maybeSingle();

  if (!art) {
    return { success: false, error: "Artículo no encontrado" };
  }

  const storagePath = `${ctx.organizacion.id}/${articuloId}-${Date.now()}.${ext}`;
  const buffer = new Uint8Array(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from(PRODUCTS_IMAGES_BUCKET)
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadErr) {
    return { success: false, error: uploadErr.message };
  }

  const { error: updErr } = await supabase
    .from("articulos")
    .update({ imagen_path: storagePath })
    .eq("id", articuloId)
    .eq("organizacion_id", ctx.organizacion.id);

  if (updErr) {
    return { success: false, error: updErr.message };
  }

  if (art.imagen_path) {
    await supabase.storage.from(PRODUCTS_IMAGES_BUCKET).remove([art.imagen_path]);
  }

  revalidatePath("/catalogo");
  revalidatePath(`/catalogo/${articuloId}`);
  return { success: true, data: { imagenPath: storagePath } };
}

export const eliminarImagenArticulo = createAction({
  schema: z.object({ articulo_id: z.string().trim().min(1, "ID obligatorio") }),
  permission: { modulo: "catalogo", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data: art } = await supabase
      .from("articulos")
      .select("imagen_path")
      .eq("id", input.articulo_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .maybeSingle();

    if (art?.imagen_path) {
      await supabase.storage.from(PRODUCTS_IMAGES_BUCKET).remove([art.imagen_path]);
    }

    const { error } = await supabase
      .from("articulos")
      .update({ imagen_path: null })
      .eq("id", input.articulo_id)
      .eq("organizacion_id", ctx.organizacion.id);

    if (error) throw new Error(error.message);
    revalidatePath("/catalogo");
    revalidatePath(`/catalogo/${input.articulo_id}`);
    return { ok: true };
  },
});

export const duplicarArticulo = createAction({
  schema: z.object({ id: z.string().trim().min(1, "ID obligatorio") }),
  permission: { modulo: "catalogo", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data: orig, error: origErr } = await supabase
      .from("articulos")
      .select("*")
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .single();

    if (origErr || !orig) {
      throw new Error("Artículo no encontrado");
    }

    // Generar referencia única (SKU) evitando colisión con unique(organizacion_id, referencia)
    const baseRef = `${orig.referencia}-COPIA`;
    const { data: existingRefs } = await supabase
      .from("articulos")
      .select("referencia")
      .eq("organizacion_id", ctx.organizacion.id)
      .ilike("referencia", `${baseRef}%`);

    const usedRefs = new Set((existingRefs ?? []).map((r) => r.referencia.toUpperCase()));
    let nuevaRef = baseRef;
    let counter = 2;
    while (usedRefs.has(nuevaRef.toUpperCase())) {
      nuevaRef = `${baseRef}-${counter}`;
      counter++;
    }

    const { data: nuevo, error: insErr } = await supabase
      .from("articulos")
      .insert({
        organizacion_id: ctx.organizacion.id,
        referencia: nuevaRef,
        referencia_proveedor: orig.referencia_proveedor,
        nombre: `${orig.nombre} (copia)`,
        descripcion: orig.descripcion,
        tipo: orig.tipo,
        uso_comercial: orig.uso_comercial,
        categoria_id: orig.categoria_id,
        unidad: orig.unidad,
        precio_venta: orig.precio_venta,
        iva_id: orig.iva_id,
        controla_stock: orig.controla_stock,
        traza: orig.traza,
        stock_minimo: orig.stock_minimo,
        largo_cm: orig.largo_cm,
        ancho_cm: orig.ancho_cm,
        alto_cm: orig.alto_cm,
        peso_kg: orig.peso_kg,
        activo: orig.activo,
      })
      .select("*")
      .single();

    if (insErr || !nuevo) {
      throw new Error(insErr?.message ?? "Error al duplicar artículo");
    }

    // Copiar imagen en Storage si el original tiene imagen
    if (orig.imagen_path) {
      const ext = orig.imagen_path.split(".").pop() || "jpg";
      const newPath = `${ctx.organizacion.id}/${nuevo.id}-${Date.now()}.${ext}`;
      const { error: copyErr } = await supabase.storage
        .from(PRODUCTS_IMAGES_BUCKET)
        .copy(orig.imagen_path, newPath);
      if (!copyErr) {
        await supabase
          .from("articulos")
          .update({ imagen_path: newPath })
          .eq("id", nuevo.id)
          .eq("organizacion_id", ctx.organizacion.id);
      }
    }

    // Copiar coste base si el usuario tiene permiso
    if (hasPermission(ctx, "catalogo", "ver_costes")) {
      const { data: costeOrig } = await supabase
        .from("articulos_costes")
        .select("coste_compra, coste_escandallo")
        .eq("articulo_id", orig.id)
        .is("variante_id", null)
        .is("eliminado_en", null)
        .maybeSingle();

      if (costeOrig) {
        await supabase.from("articulos_costes").insert({
          organizacion_id: ctx.organizacion.id,
          articulo_id: nuevo.id,
          variante_id: null,
          coste_compra: costeOrig.coste_compra,
          coste_escandallo: costeOrig.coste_escandallo,
        });
      }
    }

    revalidatePath("/catalogo");
    return nuevo;
  },
});

const guardarDatosCompraSchema = z.object({
  articulo_id: z.string().trim().min(1, "ID de artículo obligatorio"),
  filas: z.array(
    z.object({
      id: z.string().trim().min(1).optional(),
      proveedor_id: z.string().trim().min(1, "Proveedor obligatorio"),
      referencia_proveedor: z.string().trim().optional().nullable(),
      coste: z.coerce.number().min(0).default(0),
      coste_envio: z.coerce.number().min(0).default(0),
      enlace: z.string().trim().optional().nullable(),
      observaciones: z.string().trim().optional().nullable(),
    }),
  ),
});

export const guardarDatosCompraArticulo = createAction({
  schema: guardarDatosCompraSchema,
  permission: { modulo: "catalogo", accion: "ver_costes" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();

    const { data: existing } = await supabase
      .from("articulos_proveedores")
      .select("id")
      .eq("articulo_id", input.articulo_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null);

    const keepIds = new Set(
      input.filas.map((f) => f.id).filter((id): id is string => Boolean(id)),
    );
    const removeIds = (existing ?? [])
      .map((r) => r.id)
      .filter((id) => !keepIds.has(id));

    if (removeIds.length > 0) {
      const { error } = await supabase
        .from("articulos_proveedores")
        .update({ eliminado_en: nowIso })
        .in("id", removeIds)
        .eq("articulo_id", input.articulo_id)
        .eq("organizacion_id", ctx.organizacion.id);
      if (error) throw new Error(error.message);
    }

    for (const f of input.filas) {
      if (f.id) {
        const { error } = await supabase
          .from("articulos_proveedores")
          .update({
            proveedor_id: f.proveedor_id,
            referencia_proveedor: f.referencia_proveedor || null,
            coste: f.coste,
            coste_envio: f.coste_envio,
            enlace: f.enlace || null,
            observaciones: f.observaciones || null,
          })
          .eq("id", f.id)
          .eq("articulo_id", input.articulo_id)
          .eq("organizacion_id", ctx.organizacion.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("articulos_proveedores").insert({
          organizacion_id: ctx.organizacion.id,
          articulo_id: input.articulo_id,
          proveedor_id: f.proveedor_id,
          referencia_proveedor: f.referencia_proveedor || null,
          coste: f.coste,
          coste_envio: f.coste_envio,
          enlace: f.enlace || null,
          observaciones: f.observaciones || null,
        });
        if (error) throw new Error(error.message);
      }
    }

    // Sincronizar articulos_costes.coste_compra con el mayor coste de proveedor
    if (input.filas.length > 0) {
      const maxCoste = input.filas.reduce(
        (max, f) => Math.max(max, Number(f.coste || 0)),
        0,
      );
      const { data: existingCoste } = await supabase
        .from("articulos_costes")
        .select("id")
        .eq("articulo_id", input.articulo_id)
        .is("variante_id", null)
        .is("eliminado_en", null)
        .maybeSingle();

      if (existingCoste) {
        await supabase
          .from("articulos_costes")
          .update({ coste_compra: maxCoste })
          .eq("id", existingCoste.id);
      } else {
        await supabase.from("articulos_costes").insert({
          organizacion_id: ctx.organizacion.id,
          articulo_id: input.articulo_id,
          variante_id: null,
          coste_compra: maxCoste,
        });
      }
    }

    revalidatePath(`/catalogo/${input.articulo_id}`);
    revalidatePath("/catalogo");
    return { ok: true };
  },
});
