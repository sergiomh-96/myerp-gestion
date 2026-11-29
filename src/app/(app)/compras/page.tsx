import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerResumenCompras } from "@/modules/compras/queries/compras";
import { ComprasView } from "@/modules/compras/components/compras-view";

export default async function ComprasPage() {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "compras", "ver")) {
    return <SinPermiso />;
  }

  const data = await obtenerResumenCompras(ctx);
  return <ComprasView {...data} />;
}
