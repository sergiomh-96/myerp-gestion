import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerResumenFinanzas } from "@/modules/finanzas/queries/finanzas";
import { FinanzasView } from "@/modules/finanzas/components/finanzas-view";

export default async function FinanzasPage() {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "finanzas", "ver")) {
    return <SinPermiso />;
  }

  const data = await obtenerResumenFinanzas(ctx);
  return <FinanzasView {...data} />;
}
