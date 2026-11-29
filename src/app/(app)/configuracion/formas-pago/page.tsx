import { requireContexto } from "@/lib/auth/context";
import { listarFormasYPlazos } from "@/modules/configuracion/queries/configuracion";
import { FormasPagoView } from "@/modules/configuracion/components/formas-pago-view";

export default async function FormasPagoPage() {
  const ctx = await requireContexto();
  const { formas, plazos } = await listarFormasYPlazos(ctx);
  return <FormasPagoView formas={formas} plazos={plazos} />;
}
