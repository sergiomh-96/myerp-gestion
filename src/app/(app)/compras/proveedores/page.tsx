import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { listarProveedores } from "@/modules/compras/queries/compras";
import { ProveedoresView } from "@/modules/compras/components/proveedores-view";

export default async function ProveedoresPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string; page?: string }>;
}) {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "compras", "ver")) {
    return <SinPermiso />;
  }

  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const { items, total, pageSize } = await listarProveedores(ctx, {
    q: sp.q,
    estado: sp.estado,
    page,
  });

  return (
    <ProveedoresView
      items={items}
      total={total}
      page={page}
      pageSize={pageSize}
      puedeCrear={hasPermission(ctx, "compras", "crear")}
      puedeBorrar={hasPermission(ctx, "compras", "borrar")}
    />
  );
}
