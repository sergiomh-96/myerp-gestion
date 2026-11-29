import { CheckCircle2, ShieldAlert } from "lucide-react";
import { hasPermission, requireContexto } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { addMoney, formatCurrency, multiplyMoney, subtractMoney } from "@/lib/math/money";

export default async function InformesPage() {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, "informes", "ver")) {
    return <SinPermiso />;
  }

  const supabase = await createClient();
  const [factRes, cliRes, exRes, vencRes, regRes] = await Promise.all([
    supabase
      .from("documentos_venta")
      .select("cliente_id, base_imponible, total, fecha_emision")
      .eq("organizacion_id", ctx.organizacion.id)
      .in("tipo", ["factura", "rectificativa", "simplificada"])
      .eq("estado", "emitida")
      .is("eliminado_en", null),
    supabase
      .from("clientes")
      .select("id, nombre")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null),
    supabase
      .from("existencias")
      .select("fisico, coste_medio")
      .eq("organizacion_id", ctx.organizacion.id),
    supabase
      .from("vencimientos")
      .select("importe, importe_pagado, estado, fecha_vencimiento")
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("tipo", "cobro")
      .neq("estado", "cobrado")
      .is("eliminado_en", null),
    supabase
      .from("registros_facturacion")
      .select("secuencia, hash_anterior, hash_actual, emisor_id")
      .eq("organizacion_id", ctx.organizacion.id)
      .order("secuencia", { ascending: true }),
  ]);

  const facturas = factRes.data ?? [];
  const cliMap = new Map((cliRes.data ?? []).map((c) => [c.id, c.nombre]));

  // Ranking de clientes por facturación
  const porCliente = new Map<string, number>();
  for (const f of facturas) {
    const key = f.cliente_id ?? "sin-cliente";
    porCliente.set(key, addMoney(porCliente.get(key) ?? 0, f.total).toNumber());
  }
  const rankingClientes = Array.from(porCliente.entries())
    .map(([id, total]) => ({
      id,
      nombre: id === "sin-cliente" ? "Sin cliente" : (cliMap.get(id) ?? id),
      total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  // Valoración de stock a coste medio ponderado
  const valorStock = addMoney(
    ...(exRes.data ?? []).map((e) => multiplyMoney(Math.max(0, e.fisico), e.coste_medio)),
  );

  // Deuda pendiente
  const deudaTotal = addMoney(
    ...(vencRes.data ?? []).map((v) => subtractMoney(v.importe, v.importe_pagado)),
  );

  const ventasTotales = addMoney(...facturas.map((f) => f.total));

  // Auditoría de encadenamiento de hashes por emisor
  const registros = regRes.data ?? [];
  let cadenaIntegra = true;
  const ultimoPorEmisor = new Map<string, string>();
  for (const r of registros) {
    const esperado = ultimoPorEmisor.get(r.emisor_id) ?? null;
    if ((r.hash_anterior ?? null) !== esperado) {
      cadenaIntegra = false;
      break;
    }
    ultimoPorEmisor.set(r.emisor_id, r.hash_actual);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Informes y cumplimiento</h1>
        <p className="text-sm text-muted-foreground">
          Visión global de la organización: ventas, valoración de inventario, deuda y cadena verificable.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Facturación emitida
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatCurrency(ventasTotales)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Valoración de stock (CMP)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatCurrency(valorStock)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Deuda pendiente de cobro
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatCurrency(deudaTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Cadena de facturación
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm font-semibold">
              {cadenaIntegra ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>Íntegra ({registros.length} reg.)</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
                  <span className="text-rose-600">Discrepancia detectada</span>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ranking de clientes por facturación</CardTitle>
          <CardDescription>Top 10 clientes con facturas emitidas</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Total facturado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rankingClientes.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.nombre}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatCurrency(c.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
