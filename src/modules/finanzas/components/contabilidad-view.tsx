"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/math/money";
import { generarAsientosPendientes } from "@/modules/finanzas/actions/contabilidad";

interface ContabilidadViewProps {
  asientos: Tables<"asientos">[];
  apuntes: Tables<"apuntes">[];
  cuentas: Tables<"cuentas_contables">[];
  balance: { codigo: string; nombre: string; debe: number; haber: number; saldo: number }[];
}

export function ContabilidadView({
  asientos,
  apuntes,
  cuentas,
  balance,
}: ContabilidadViewProps) {
  const [isPending, startTransition] = React.useTransition();
  const cuentaMap = new Map(cuentas.map((c) => [c.id, c]));
  const apuntesPorAsiento = new Map<string, Tables<"apuntes">[]>();

  for (const ap of apuntes) {
    const arr = apuntesPorAsiento.get(ap.asiento_id) ?? [];
    arr.push(ap);
    apuntesPorAsiento.set(ap.asiento_id, arr);
  }

  function handleGenerar() {
    startTransition(async () => {
      const res = await generarAsientosPendientes({});
      if (!res.success) toast.error(res.error);
      else toast.success(`Generados ${res.data.contabilizados} asiento(s) contables`);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <Link
            href="/finanzas"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a finanzas
          </Link>
          <h1 className="text-xl font-semibold">Contabilidad PGC (Partida Doble)</h1>
          <p className="text-sm text-muted-foreground">
            Libro Diario y Balance de Sumas y Saldos generados automáticamente con trazabilidad al documento origen.
          </p>
        </div>

        <Button onClick={handleGenerar} disabled={isPending}>
          <RefreshCw className="mr-1.5 h-4 w-4" />
          {isPending ? "Contabilizando..." : "Generar asientos pendientes"}
        </Button>
      </div>

      <Tabs defaultValue="diario" className="space-y-4">
        <TabsList>
          <TabsTrigger value="diario">Libro Diario ({asientos.length})</TabsTrigger>
          <TabsTrigger value="balance">Sumas y Saldos ({balance.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="diario" className="space-y-4">
          {asientos.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No hay asientos contabilizados para el emisor activo. Pulsa &quot;Generar asientos pendientes&quot; para contabilizar las facturas emitidas.
              </CardContent>
            </Card>
          ) : (
            asientos.map((as) => (
              <Card key={as.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">
                      Asiento #{as.numero_asiento} — {as.concepto}
                    </CardTitle>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {as.fecha}
                    </span>
                  </div>
                  {as.origen_tipo === "factura_venta" && as.origen_id ? (
                    <CardDescription>
                      <Link
                        href={`/ventas/${as.origen_id}`}
                        className="text-xs text-primary hover:underline"
                      >
                        Ver factura origen →
                      </Link>
                    </CardDescription>
                  ) : null}
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cuenta PGC</TableHead>
                        <TableHead>Descripción</TableHead>
                        <TableHead className="text-right">Debe</TableHead>
                        <TableHead className="text-right">Haber</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(apuntesPorAsiento.get(as.id) ?? []).map((ap) => {
                        const c = cuentaMap.get(ap.cuenta_id);
                        return (
                          <TableRow key={ap.id}>
                            <TableCell className="font-mono text-xs font-medium">
                              {c ? `${c.codigo} — ${c.nombre}` : ap.cuenta_id}
                            </TableCell>
                            <TableCell className="text-sm">{ap.descripcion ?? "—"}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {ap.debe > 0 ? formatCurrency(ap.debe) : "—"}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {ap.haber > 0 ? formatCurrency(ap.haber) : "—"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="balance">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cuenta</TableHead>
                    <TableHead className="text-right">Suma Debe</TableHead>
                    <TableHead className="text-right">Suma Haber</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {balance.map((b) => (
                    <TableRow key={b.codigo}>
                      <TableCell className="font-medium">
                        <span className="font-mono text-xs text-muted-foreground">
                          {b.codigo}
                        </span>{" "}
                        {b.nombre}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(b.debe)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(b.haber)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatCurrency(b.saldo)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
