import { notFound } from "next/navigation";
import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerProveedorDetalle } from "@/modules/compras/queries/compras";
import { ProveedorDetalleView } from "@/modules/compras/components/proveedor-detalle-view";

export default async function ProveedorDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "compras", "ver")) {
    return <SinPermiso />;
  }

  const { id } = await params;
  const detalle = await obtenerProveedorDetalle(ctx, id);
  if (!detalle) notFound();

  return <ProveedorDetalleView {...detalle} />;
}
