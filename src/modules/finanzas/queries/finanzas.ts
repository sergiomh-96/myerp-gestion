import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/lib/auth/context";
import { addMoney, subtractMoney } from "@/lib/math/money";

export async function obtenerResumenFinanzas(ctx: AppContext) {
  const supabase = await createClient();
  const emisorId = ctx.emisorActivo?.id;

  let qVenc = supabase
    .from("vencimientos")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("fecha_vencimiento", { ascending: true });

  let qGastos = supabase
    .from("gastos")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("fecha", { ascending: false });

  let qCuentas = supabase
    .from("cuentas_bancarias")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null);

  let qFacturas = supabase
    .from("documentos_venta")
    .select("id, codigo_formateado, fecha_emision, base_imponible, total_iva, total_recargo, total_irpf, total")
    .eq("organizacion_id", ctx.organizacion.id)
    .in("tipo", ["factura", "rectificativa", "simplificada"])
    .eq("estado", "emitida")
    .is("eliminado_en", null)
    .order("fecha_emision", { ascending: false });

  if (emisorId) {
    qVenc = qVenc.eq("emisor_id", emisorId);
    qGastos = qGastos.eq("emisor_id", emisorId);
    qCuentas = qCuentas.eq("emisor_id", emisorId);
    qFacturas = qFacturas.eq("emisor_id", emisorId);
  }

  const [vencRes, gastosRes, cuentasRes, factRes] = await Promise.all([
    qVenc,
    qGastos,
    qCuentas,
    qFacturas,
  ]);

  const vencimientos = vencRes.data ?? [];
  const gastos = gastosRes.data ?? [];
  const cuentas = cuentasRes.data ?? [];
  const facturas = factRes.data ?? [];

  // Cálculo fiscal exacto (Modelo 303 / 130 orientativo) con decimal.js
  const ivaRepercutido = addMoney(...facturas.map((f) => f.total_iva));
  const baseVentas = addMoney(...facturas.map((f) => f.base_imponible));
  const irpfRetenidoVentas = addMoney(...facturas.map((f) => f.total_irpf));

  const ivaSoportado = addMoney(
    ...gastos.filter((g) => g.iva_deducible).map((g) => g.cuota_iva),
  );
  const baseGastos = addMoney(...gastos.map((g) => g.base_imponible));

  const resultado303 = subtractMoney(ivaRepercutido, ivaSoportado);
  const rendimientoNeto = subtractMoney(baseVentas, baseGastos);

  // Pendiente de cobro
  const pendienteCobro = addMoney(
    ...vencimientos
      .filter((v) => v.tipo === "cobro" && v.estado !== "cobrado")
      .map((v) => subtractMoney(v.importe, v.importe_pagado)),
  );

  const saldoInicialTotal = addMoney(...cuentas.map((c) => c.saldo_inicial));

  return {
    vencimientos,
    gastos,
    cuentas,
    facturas,
    kpis: {
      pendienteCobro: pendienteCobro.toNumber(),
      saldoBancos: saldoInicialTotal.toNumber(),
      ivaRepercutido: ivaRepercutido.toNumber(),
      ivaSoportado: ivaSoportado.toNumber(),
      resultado303: resultado303.toNumber(),
      baseVentas: baseVentas.toNumber(),
      baseGastos: baseGastos.toNumber(),
      rendimientoNeto: rendimientoNeto.toNumber(),
      irpfRetenidoVentas: irpfRetenidoVentas.toNumber(),
    },
  };
}
