import { requireContexto } from "@/lib/auth/context";
import {
  listarEmisores,
  listarImpuestos,
} from "@/modules/configuracion/queries/configuracion";
import { EmisoresView } from "@/modules/configuracion/components/emisores-view";

export default async function EmisoresPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const ctx = await requireContexto();
  const { q } = await searchParams;

  const [emisores, impuestos] = await Promise.all([
    listarEmisores(ctx, q),
    listarImpuestos(ctx),
  ]);

  const irpfOptions = impuestos
    .filter((i) => i.tipo === "irpf" && i.activo)
    .map((i) => ({ id: i.id, nombre: i.nombre }));

  return <EmisoresView emisores={emisores} irpfOptions={irpfOptions} />;
}
