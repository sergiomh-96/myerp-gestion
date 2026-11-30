import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { listarDocumentosVenta } from "@/modules/ventas/queries/ventas";
import { VentasView } from "@/modules/ventas/components/ventas-view";

export default async function VentasPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tipo?: string; page?: string }>;
}) {
  const ctx = await requireContexto();
  if (
    !hasPermission(ctx, "ventas", "ver") &&
    !hasPermission(ctx, "facturacion", "ver")
  ) {
    return <SinPermiso />;
  }

  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const data = await listarDocumentosVenta(ctx, {
    q: sp.q,
    tipo: sp.tipo,
    page,
  });

  return (
    <VentasView
      items={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      clientes={data.clientes}
      puedeCrear={hasPermission(ctx, "ventas", "crear")}
      puedeBorrar={hasPermission(ctx, "ventas", "borrar")}
    />
  );
}
