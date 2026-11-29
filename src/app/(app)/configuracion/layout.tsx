import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { ConfigNavTabs } from "@/modules/configuracion/components/config-nav-tabs";

export default async function ConfiguracionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireContexto();

  if (!hasPermission(ctx, "configuracion", "ver")) {
    return <SinPermiso mensaje="Solo los usuarios con permiso de configuración pueden acceder a esta sección." />;
  }

  return (
    <div>
      <ConfigNavTabs />
      {children}
    </div>
  );
}
