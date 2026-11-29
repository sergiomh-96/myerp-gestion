import { requireContexto } from "@/lib/auth/context";
import { listarImpuestos } from "@/modules/configuracion/queries/configuracion";
import { ImpuestosView } from "@/modules/configuracion/components/impuestos-view";

export default async function ImpuestosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const ctx = await requireContexto();
  const { q } = await searchParams;
  const impuestos = await listarImpuestos(ctx, q);
  return <ImpuestosView impuestos={impuestos} />;
}
