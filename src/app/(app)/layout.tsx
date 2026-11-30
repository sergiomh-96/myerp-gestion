import { Suspense } from "react";
import { connection } from "next/server";
import { hasPermission, requireContexto } from "@/lib/auth/context";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { Skeleton } from "@/components/ui/skeleton";

function parseModulosActivos(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "boolean") result[k] = v;
  }
  return result;
}

function AppShellSkeleton() {
  return (
    <div className="flex min-h-screen w-full bg-muted/20">
      <div className="hidden w-60 shrink-0 border-r bg-card p-3 md:block">
        <Skeleton className="h-12 w-full" />
        <div className="mt-4 space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      </div>
      <div className="flex flex-1 flex-col">
        <div className="h-14 border-b bg-background px-4" />
        <div className="mx-auto w-full max-w-[90rem] space-y-4 p-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  await connection();
  const ctx = await requireContexto();
  const emisoresOpts = ctx.emisores.map((e) => ({
    id: e.id,
    nombre_fiscal: e.nombre_fiscal,
    nombre_comercial: e.nombre_comercial,
    nif: e.nif,
  }));
  const puedeConfiguracion = hasPermission(ctx, "configuracion", "ver");

  return (
    <div className="flex min-h-screen w-full bg-muted/20">
      <AppSidebar
        organizacionNombre={ctx.organizacion.nombre}
        emisores={emisoresOpts}
        emisorActivoId={ctx.emisorActivo?.id ?? null}
        permisos={Array.from(ctx.permisos)}
        modulosActivos={parseModulosActivos(ctx.organizacion.modulos_activos)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          nombreCompleto={ctx.nombreCompleto}
          email={ctx.email}
          rolNombre={ctx.rol.nombre}
          puedeConfiguracion={puedeConfiguracion}
          organizacionNombre={ctx.organizacion.nombre}
          emisores={emisoresOpts}
          emisorActivoId={ctx.emisorActivo?.id ?? null}
        />

        <main className="mx-auto w-full max-w-[90rem] flex-1 p-4 pb-20 md:p-6 md:pb-8">
          {children}
        </main>
      </div>

      <MobileBottomNav puedeConfiguracion={puedeConfiguracion} />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
