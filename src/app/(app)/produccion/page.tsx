import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerResumenProduccion } from "@/modules/produccion/queries/produccion";
import { ProduccionView } from "@/modules/produccion/components/produccion-view";

export default async function ProduccionPage() {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "produccion", "ver")) {
    return <SinPermiso />;
  }

  const data = await obtenerResumenProduccion(ctx);
  return <ProduccionView {...data} />;
}
