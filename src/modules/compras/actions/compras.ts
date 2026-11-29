"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import { addMoney, applyPercentage, multiplyMoney } from "@/lib/math/money";
import {
  pedidoCompraSchema,
  proveedorSchema,
  recibirPedidoSchema,
} from "@/modules/compras/schemas/compras";

export const crearProveedor = createAction({
  schema: proveedorSchema,
  permission: { modulo: "compras", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("proveedores")
      .insert({
        organizacion_id: ctx.organizacion.id,
        nombre: input.nombre,
        nif: input.nif || null,
        email: input.email || null,
        telefono: input.telefono || null,
        plazo_entrega_dias: input.plazo_entrega_dias ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/compras");
    return data;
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
