import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { listarArticulos } from "@/modules/catalogo/queries/catalogo";
import { CatalogoView } from "@/modules/catalogo/components/catalogo-view";

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tipo?: string; page?: string }>;
}) {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "catalogo", "ver")) {
    return <SinPermiso />;
  }

  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const data = await listarArticulos(ctx, {
    q: sp.q,
    tipo: sp.tipo,
    page,
  });

  return (
    <CatalogoView
      items={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      ivas={data.ivas}
      puedeVerCostes={data.puedeVerCostes}
      puedeCrear={hasPermission(ctx, "catalogo", "crear")}
    />
  );
}
