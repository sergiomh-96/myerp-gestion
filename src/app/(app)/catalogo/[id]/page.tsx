import { notFound } from "next/navigation";
import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerArticuloDetalle } from "@/modules/catalogo/queries/catalogo";
import { ArticuloDetalleView } from "@/modules/catalogo/components/articulo-detalle-view";

export default async function ArticuloDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "catalogo", "ver")) {
    return <SinPermiso />;
  }

  const { id } = await params;
  const detalle = await obtenerArticuloDetalle(ctx, id);
  if (!detalle) notFound();

  return <ArticuloDetalleView {...detalle} />;
}
