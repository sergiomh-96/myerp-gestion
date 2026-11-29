import Link from "next/link";
import { Building2, Package, ShieldCheck, Users } from "lucide-react";
import { hasPermission, requireContexto } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function PanelPage() {
  const ctx = await requireContexto();
  const supabase = await createClient();
  const puedeConfig = hasPermission(ctx, "configuracion", "ver");

  const [clientesRes, articulosRes] = await Promise.all([
    hasPermission(ctx, "clientes", "ver")
      ? supabase
          .from("clientes")
          .select("id", { count: "exact", head: true })
          .eq("organizacion_id", ctx.organizacion.id)
          .is("eliminado_en", null)
      : Promise.resolve({ count: 0 }),
    hasPermission(ctx, "catalogo", "ver")
      ? supabase
          .from("articulos")
          .select("id", { count: "exact", head: true })
          .eq("organizacion_id", ctx.organizacion.id)
          .is("eliminado_en", null)
      : Promise.resolve({ count: 0 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Hola, {ctx.nombreCompleto}
        </h1>
        <p className="text-sm text-muted-foreground">
          {ctx.organizacion.nombre} · Rol:{" "}
          <span className="font-medium text-foreground">{ctx.rol.nombre}</span>
          {ctx.emisorActivo ? (
            <>
              {" "}
              · Emisor activo:{" "}
              <span className="font-medium text-foreground">
                {ctx.emisorActivo.nombre_comercial || ctx.emisorActivo.nombre_fiscal}
              </span>
            </>
          ) : null}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Clientes activos
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {clientesRes.count ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Artículos en catálogo
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {articulosRes.count ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Emisores visibles
            </CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums" data-testid="kpi-emisores">
              {ctx.emisores.length}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Permisos activos
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {ctx.permisos.size}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Accesos directos</CardTitle>
          <CardDescription>
            Gestiona tu cartera de clientes, catálogo con escandallos o configuración fiscal.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button size="sm" nativeButton={false} render={<Link href="/clientes" />}>
            Ir a clientes
          </Button>
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href="/catalogo" />}
          >
            Ir a catálogo y escandallos
          </Button>
          {puedeConfig ? (
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={<Link href="/configuracion/emisores" />}
            >
              Gestionar emisores
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
