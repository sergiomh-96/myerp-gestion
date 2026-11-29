"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import { addMoney, applyPercentage, subtractMoney } from "@/lib/math/money";
import {
  cobroPagoSchema,
  cuentaBancariaSchema,
  gastoSchema,
} from "@/modules/finanzas/schemas/finanzas";

export const registrarCobroPago = createAction({
  schema: cobroPagoSchema,
  permission: { modulo: "finanzas", accion: "crear" },
  handler: async (input) => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fn_registrar_cobro_pago", {
      p_vencimiento_id: input.vencimiento_id,
      p_importe: input.importe,
      p_fecha: input.fecha,
      p_cuenta_bancaria_id: input.cuenta_bancaria_id || null,
      p_referencia: input.referencia || null,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/finanzas");
    return data;
  },
});

export const crearGasto = createAction({
  schema: gastoSchema,
  permission: { modulo: "finanzas", accion: "crear" },
  handler: async (input, ctx) => {
    if (!ctx.emisorActivo) {
      throw new Error("Selecciona un emisor activo para imputar el gasto");
    }
    const cuotaIva = applyPercentage(input.base_imponible, input.iva_pct);
    const cuotaIrpf = applyPercentage(input.base_imponible, input.irpf_pct);
    const total = subtractMoney(addMoney(input.base_imponible, cuotaIva), cuotaIrpf);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gastos")
      .insert({
        organizacion_id: ctx.organizacion.id,
        emisor_id: ctx.emisorActivo.id,
        proveedor_nombre: input.proveedor_nombre,
        proveedor_nif: input.proveedor_nif || null,
        categoria: input.categoria,
        numero_factura: input.numero_factura || null,
        fecha: input.fecha,
        base_imponible: input.base_imponible,
        iva_pct: input.iva_pct,
        cuota_iva: cuotaIva.toNumber(),
        irpf_pct: input.irpf_pct,
        cuota_irpf: cuotaIrpf.toNumber(),
        total: total.toNumber(),
        iva_deducible: input.iva_deducible,
        notas: input.notas || null,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    revalidatePath("/finanzas");
    return data;
  },
});

export const crearCuentaBancaria = createAction({
  schema: cuentaBancariaSchema,
  permission: { modulo: "finanzas", accion: "crear" },
  handler: async (input, ctx) => {
    if (!ctx.emisorActivo) {
      throw new Error("Selecciona un emisor activo");
    }
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("cuentas_bancarias")
      .insert({
        organizacion_id: ctx.organizacion.id,
        emisor_id: ctx.emisorActivo.id,
        nombre: input.nombre,
        iban: input.iban,
        saldo_inicial: input.saldo_inicial,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    revalidatePath("/finanzas");
    return data;
  },
});
