import { hasPermission, requireContexto } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { addMoney, subtractMoney } from "@/lib/math/money";
import { ContabilidadView } from "@/modules/finanzas/components/contabilidad-view";

export default async function ContabilidadPage() {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "finanzas", "ver")) {
    return <SinPermiso />;
  }

  const supabase = await createClient();
  let qAsientos = supabase
    .from("asientos")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .order("fecha", { ascending: false })
    .order("numero_asiento", { ascending: false })
    .limit(50);

  if (ctx.emisorActivo) {
    qAsientos = qAsientos.eq("emisor_id", ctx.emisorActivo.id);
  }

  const [asientosRes, cuentasRes] = await Promise.all([
    qAsientos,
    supabase
      .from("cuentas_contables")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .order("codigo", { ascending: true }),
  ]);

  const asientos = asientosRes.data ?? [];
  const cuentas = cuentasRes.data ?? [];
  const asientoIds = asientos.map((a) => a.id);

  const apuntesRes =
    asientoIds.length > 0
      ? await supabase
          .from("apuntes")
          .select("*")
          .in("asiento_id", asientoIds)
      : { data: [] };

  const apuntes = apuntesRes.data ?? [];

  // Balance de sumas y saldos
  const accMap = new Map<string, { debe: number; haber: number }>();
  for (const ap of apuntes) {
    const prev = accMap.get(ap.cuenta_id) ?? { debe: 0, haber: 0 };
    accMap.set(ap.cuenta_id, {
      debe: addMoney(prev.debe, ap.debe).toNumber(),
      haber: addMoney(prev.haber, ap.haber).toNumber(),
    });
  }

  const balance = cuentas
    .filter((c) => accMap.has(c.id))
    .map((c) => {
      const totals = accMap.get(c.id) ?? { debe: 0, haber: 0 };
      return {
        codigo: c.codigo,
        nombre: c.nombre,
        debe: totals.debe,
        haber: totals.haber,
        saldo: subtractMoney(totals.debe, totals.haber).toNumber(),
      };
    });

  return (
    <ContabilidadView
      asientos={asientos}
      apuntes={apuntes}
      cuentas={cuentas}
      balance={balance}
    />
  );
}
