import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { listarClientes } from "@/modules/clientes/queries/clientes";
import { ClientesView } from "@/modules/clientes/components/clientes-view";

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string; page?: string }>;
}) {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "clientes", "ver")) {
    return <SinPermiso />;
  }

  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const { items, total, pageSize } = await listarClientes(ctx, {
    q: sp.q,
    estado: sp.estado,
    page,
  });

  return (
    <ClientesView
      items={items}
      total={total}
      page={page}
      pageSize={pageSize}
      puedeCrear={hasPermission(ctx, "clientes", "crear")}
      puedeBorrar={hasPermission(ctx, "clientes", "borrar")}
    />
  );
}
