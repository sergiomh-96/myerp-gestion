import { notFound } from "next/navigation";
import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerClienteDetalle } from "@/modules/clientes/queries/clientes";
import { ClienteDetalleView } from "@/modules/clientes/components/cliente-detalle-view";

export default async function ClienteDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "clientes", "ver")) {
    return <SinPermiso />;
  }

  const { id } = await params;
  const detalle = await obtenerClienteDetalle(ctx, id);
  if (!detalle) notFound();

  return <ClienteDetalleView {...detalle} />;
}
