"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasPermission } from "@/lib/auth/context";
import { createAction } from "@/lib/actions/create-action";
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
      nombre: input.nombre,
      descripcion: input.descripcion || null,
      tipo: input.tipo,
      categoria_id: input.categoria_id || null,
      unidad: input.unidad,
      precio_venta: input.precio_venta,
      iva_id: input.iva_id || null,
      controla_stock: input.tipo === "servicio" ? false : input.controla_stock,
      traza: input.traza,
      stock_minimo: input.stock_minimo,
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
    const { data, error } = await supabase
      .from("articulos_variantes")
      .insert({
        organizacion_id: ctx.organizacion.id,
        articulo_id: input.articulo_id,
        sku: input.sku,
        nombre: input.nombre,
        codigo_barras: input.codigo_barras || null,
        atributos: input.atributos,
        precio_venta: input.precio_venta ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/catalogo/${input.articulo_id}`);
    return data;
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
    escandallo_id: z.string().uuid(),
    articulo_id: z.string().uuid(),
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
    escandallo_id: z.string().uuid(),
    articulo_id: z.string().uuid(),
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
    escandallo_id: z.string().uuid(),
    articulo_id: z.string().uuid(),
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

export const importarArticulosCsv = createAction({
  schema: importarArticulosCsvSchema,
  permission: { modulo: "catalogo", accion: "crear" },
  handler: async (input, ctx) => {
    const { rows } = parseCsv(input.csvText);
    if (rows.length === 0) throw new Error("El archivo CSV está vacío");

    const validos: Array<{
      organizacion_id: string;
      referencia: string;
      nombre: string;
      tipo: "compraventa" | "ensamblado" | "componente" | "servicio";
      unidad: string;
      precio_venta: number;
    }> = [];
    const errores: string[] = [];

    rows.forEach((row, index) => {
      const rawTipo = row["tipo"] ?? "compraventa";
      const tipo = ["compraventa", "ensamblado", "componente", "servicio"].includes(
        rawTipo,
      )
        ? (rawTipo as "compraventa" | "ensamblado" | "componente" | "servicio")
        : "compraventa";

      const parsed = articuloSchema.safeParse({
        referencia: row["referencia"] || row["sku"] || "",
        nombre: row["nombre"] || "",
        tipo,
        unidad: row["unidad"] || "ud",
        precio_venta: Number((row["precio_venta"] || row["precio"] || "0").replace(",", ".")),
      });
      if (!parsed.success) {
        errores.push(
          `Fila ${index + 2}: ${parsed.error.issues[0]?.message ?? "inválida"}`,
        );
      } else {
        validos.push({
          organizacion_id: ctx.organizacion.id,
          referencia: parsed.data.referencia,
          nombre: parsed.data.nombre,
          tipo: parsed.data.tipo,
          unidad: parsed.data.unidad,
          precio_venta: parsed.data.precio_venta,
        });
      }
    });

    if (validos.length > 0) {
      const supabase = await createClient();
      const { error } = await supabase.from("articulos").insert(validos);
      if (error) throw new Error(error.message);
    }

    revalidatePath("/catalogo");
    return { importados: validos.length, errores };
  },
});
