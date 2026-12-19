import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { listarLeads, obtenerConfigWebhookLeads } from "@/modules/clientes/queries/leads";
import { LeadsView } from "@/modules/clientes/components/leads-view";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    estado?: string;
    platform?: string;
    page?: string;
  }>;
}) {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "clientes", "ver")) {
    return <SinPermiso />;
  }

  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [{ items, total, pageSize, platforms }, webhookCfg] = await Promise.all([
    listarLeads(ctx, {
      q: sp.q,
      estado: sp.estado,
      platform: sp.platform,
      page,
    }),
    obtenerConfigWebhookLeads(ctx),
  ]);

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://tu-dominio.com";

  return (
    <LeadsView
      organizacionId={ctx.organizacion.id}
      items={items}
      total={total}
      page={page}
      pageSize={pageSize}
      platforms={platforms}
      webhookUrl={`${appUrl}/api/webhooks/leads`}
      initialWebhookToken={webhookCfg.webhookToken}
      puedeCrear={hasPermission(ctx, "clientes", "crear")}
      puedeEditar={hasPermission(ctx, "clientes", "editar")}
      puedeBorrar={hasPermission(ctx, "clientes", "borrar")}
    />
  );
}
