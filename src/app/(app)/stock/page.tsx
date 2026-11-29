import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerResumenStock } from "@/modules/stock/queries/stock";
import { StockView } from "@/modules/stock/components/stock-view";

export default async function StockPage() {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "stock", "ver")) {
    return <SinPermiso />;
  }

  const data = await obtenerResumenStock(ctx);
  return <StockView {...data} />;
}
