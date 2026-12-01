"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import { addMoney, applyPercentage, multiplyMoney } from "@/lib/math/money";
import {
  contactoProveedorSchema,
  pedidoCompraSchema,
  proveedorSchema,
  recibirPedidoSchema,
} from "@/modules/compras/schemas/compras";

export const crearProveedor = createAction({
  schema: proveedorSchema,
  permission: { modulo: "compras", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      nombre: input.nombre,
      nif: input.nif || null,
      email: input.email || null,
      telefono: input.telefono || null,
      direccion: input.direccion || null,
      codigo_postal: input.codigo_postal || null,
      ciudad: input.ciudad || null,
      provincia: input.provincia || null,
      pais: (input.pais || "ES").toUpperCase(),
      web: input.web || null,
      plazo_entrega_dias: input.plazo_entrega_dias ?? null,
      regimen_fiscal: input.regimen_fiscal,
      descuento_pct: input.descuento_pct,
      aplica_irpf: input.aplica_irpf,
      irpf_pct: input.aplica_irpf ? input.irpf_pct : 0,
      iban: input.iban || null,
      tipos_pago_aceptados: input.tipos_pago_aceptados,
      activo: input.activo,
      notas: input.notas || null,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("proveedores")
        .update(payload)
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath("/compras");
      revalidatePath("/compras/proveedores");
      revalidatePath(`/compras/proveedores/${input.id}`);
      return data;
    }

    const { data, error } = await supabase
      .from("proveedores")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/compras");
    revalidatePath("/compras/proveedores");
    return data;
  },
});

export const guardarContactoProveedor = createAction({
  schema: contactoProveedorSchema,
  permission: { modulo: "compras", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("proveedores_contactos")
      .insert({
        organizacion_id: ctx.organizacion.id,
        proveedor_id: input.proveedor_id,
        nombre: input.nombre,
        cargo: input.cargo || null,
        email: input.email || null,
        telefono: input.telefono || null,
        es_principal: input.es_principal,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/compras/proveedores/${input.proveedor_id}`);
    return data;
  },
});

export const eliminarContactoProveedor = createAction({
  schema: z.object({
    id: z.string().trim().min(1, "ID obligatorio"),
    proveedor_id: z.string().trim().min(1, "ID de proveedor obligatorio"),
  }),
  permission: { modulo: "compras", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("proveedores_contactos")
      .delete()
      .eq("id", input.id)
      .eq("proveedor_id", input.proveedor_id)
      .eq("organizacion_id", ctx.organizacion.id);
    if (error) throw new Error(error.message);
    revalidatePath(`/compras/proveedores/${input.proveedor_id}`);
    return { id: input.id };
  },
});

export const eliminarProveedor = createAction({
  schema: z.object({ id: z.string().trim().min(1, "ID obligatorio") }),
  permission: { modulo: "compras", accion: "borrar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data: deleted, error } = await supabase
      .from("proveedores")
      .delete()
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id)
      .select("id");

    if (error) {
      if (error.code === "23503") {
        throw new Error(
          "No se puede eliminar este proveedor porque tiene pedidos o artículos asociados.",
        );
      }
      throw new Error(error.message);
    }

    if (!deleted || deleted.length === 0) {
      const { error: softErr } = await supabase
        .from("proveedores")
        .update({ eliminado_en: new Date().toISOString(), activo: false })
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id);
      if (softErr) throw new Error(softErr.message);
    }

    revalidatePath("/compras");
    revalidatePath("/compras/proveedores");
    return { id: input.id };
  },
});

export const duplicarProveedor = createAction({
  schema: z.object({ id: z.string().trim().min(1, "ID obligatorio") }),
  permission: { modulo: "compras", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data: orig, error: fetchErr } = await supabase
      .from("proveedores")
      .select("*")
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .single();

    if (fetchErr || !orig) throw new Error("Proveedor no encontrado");

    const { data: nuevo, error: insErr } = await supabase
      .from("proveedores")
      .insert({
        organizacion_id: ctx.organizacion.id,
        nombre: `${orig.nombre} (copia)`,
        nif: orig.nif,
        email: orig.email,
        telefono: orig.telefono,
        direccion: orig.direccion,
        codigo_postal: orig.codigo_postal,
        ciudad: orig.ciudad,
        provincia: orig.provincia,
        pais: orig.pais,
        web: orig.web,
        divisa: orig.divisa,
        plazo_entrega_dias: orig.plazo_entrega_dias,
        regimen_fiscal: orig.regimen_fiscal,
        descuento_pct: orig.descuento_pct,
        aplica_irpf: orig.aplica_irpf,
        irpf_pct: orig.irpf_pct,
        iban: orig.iban,
        tipos_pago_aceptados: orig.tipos_pago_aceptados,
        activo: orig.activo,
        notas: orig.notas,
      })
      .select("*")
      .single();

    if (insErr || !nuevo) throw new Error(insErr?.message ?? "Error al duplicar proveedor");
    revalidatePath("/compras");
    revalidatePath("/compras/proveedores");
    return nuevo;
  },
});

const guardarArticulosProveedorSchema = z.object({
  proveedor_id: z.string().trim().min(1, "ID de proveedor obligatorio"),
  filas: z.array(
    z.object({
      id: z.string().trim().min(1).optional(),
      articulo_id: z.string().trim().min(1, "Artículo obligatorio"),
      referencia_proveedor: z.string().trim().optional().nullable(),
      coste: z.coerce.number().min(0).default(0),
      coste_envio: z.coerce.number().min(0).default(0),
      enlace: z.string().trim().optional().nullable(),
      observaciones: z.string().trim().optional().nullable(),
    }),
  ),
});

export const guardarArticulosProveedor = createAction({
  schema: guardarArticulosProveedorSchema,
  permission: { modulo: "catalogo", accion: "ver_costes" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();

    const { data: existing } = await supabase
      .from("articulos_proveedores")
      .select("id, articulo_id")
      .eq("proveedor_id", input.proveedor_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null);

    const affectedArtIds = new Set<string>();
    for (const r of existing ?? []) affectedArtIds.add(r.articulo_id);
    for (const f of input.filas) affectedArtIds.add(f.articulo_id);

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
        .eq("proveedor_id", input.proveedor_id)
        .eq("organizacion_id", ctx.organizacion.id);
      if (error) throw new Error(error.message);
    }

    for (const f of input.filas) {
      if (f.id) {
        const { error } = await supabase
          .from("articulos_proveedores")
          .update({
            articulo_id: f.articulo_id,
            referencia_proveedor: f.referencia_proveedor || null,
            coste: f.coste,
            coste_envio: f.coste_envio,
            enlace: f.enlace || null,
            observaciones: f.observaciones || null,
          })
          .eq("id", f.id)
          .eq("proveedor_id", input.proveedor_id)
          .eq("organizacion_id", ctx.organizacion.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("articulos_proveedores").insert({
          organizacion_id: ctx.organizacion.id,
          proveedor_id: input.proveedor_id,
          articulo_id: f.articulo_id,
          referencia_proveedor: f.referencia_proveedor || null,
          coste: f.coste,
          coste_envio: f.coste_envio,
          enlace: f.enlace || null,
          observaciones: f.observaciones || null,
        });
        if (error) throw new Error(error.message);
      }
    }

    // Recalcular coste_compra máximo en articulos_costes para los artículos afectados
    for (const artId of affectedArtIds) {
      const { data: provs } = await supabase
        .from("articulos_proveedores")
        .select("coste")
        .eq("articulo_id", artId)
        .eq("organizacion_id", ctx.organizacion.id)
        .is("eliminado_en", null);

      if (provs && provs.length > 0) {
        const maxCoste = provs.reduce(
          (max, p) => Math.max(max, Number(p.coste || 0)),
          0,
        );
        const { data: existingCoste } = await supabase
          .from("articulos_costes")
          .select("id")
          .eq("articulo_id", artId)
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
            articulo_id: artId,
            variante_id: null,
            coste_compra: maxCoste,
          });
        }
      }
      revalidatePath(`/catalogo/${artId}`);
    }

    revalidatePath(`/compras/proveedores/${input.proveedor_id}`);
    revalidatePath("/catalogo");
    return { ok: true };
  },
});

export const crearPedidoCompra = createAction({
  schema: pedidoCompraSchema,
  permission: { modulo: "compras", accion: "crear" },
  handler: async (input, ctx) => {
    if (!ctx.emisorActivo) {
      throw new Error("Selecciona un emisor activo");
    }
    const supabase = await createClient();
    const { data: art } = await supabase
      .from("articulos")
      .select("referencia, nombre")
      .eq("id", input.articulo_id)
      .single();

    const base = multiplyMoney(input.cantidad_pedida, input.coste_unitario);
    const iva = applyPercentage(base, input.iva_pct);
    const total = addMoney(base, iva);

    const { data: pedido, error } = await supabase
      .from("pedidos_compra")
      .insert({
        organizacion_id: ctx.organizacion.id,
        emisor_id: ctx.emisorActivo.id,
        proveedor_id: input.proveedor_id,
        almacen_destino_id: input.almacen_destino_id,
        codigo: input.codigo,
        base_imponible: base.toNumber(),
        total_iva: iva.toNumber(),
        total: total.toNumber(),
      })
      .select("*")
      .single();
    if (error || !pedido) throw new Error(error?.message ?? "Error creando pedido");

    const { error: linErr } = await supabase.from("pedidos_compra_lineas").insert({
      organizacion_id: ctx.organizacion.id,
      pedido_compra_id: pedido.id,
      articulo_id: input.articulo_id,
      descripcion: art ? `${art.referencia} — ${art.nombre}` : "Artículo",
      cantidad_pedida: input.cantidad_pedida,
      coste_unitario: input.coste_unitario,
      iva_pct: input.iva_pct,
    });
    if (linErr) throw new Error(linErr.message);

    revalidatePath("/compras");
    return pedido;
  },
});

export const recibirPedidoCompra = createAction({
  schema: recibirPedidoSchema,
  permission: { modulo: "compras", accion: "aprobar" },
  handler: async (input) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_recibir_pedido_compra", {
      p_pedido_id: input.pedido_id,
      p_codigo_lote: input.codigo_lote || null,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/compras");
    revalidatePath("/stock");
    return data;
  },
});
