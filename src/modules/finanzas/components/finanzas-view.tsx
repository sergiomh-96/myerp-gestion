"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, BookOpen, Landmark, Plus, Receipt } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormSheet } from "@/components/forms/form-sheet";
import { StatusBadge, type StatusVariant } from "@/components/layout/status-badge";
import { formatCurrency } from "@/lib/math/money";
import {
  crearCuentaBancaria,
  crearGasto,
  registrarCobroPago,
} from "@/modules/finanzas/actions/finanzas";

interface FinanzasViewProps {
  vencimientos: Tables<"vencimientos">[];
  gastos: Tables<"gastos">[];
  cuentas: Tables<"cuentas_bancarias">[];
  facturas: {
    id: string;
    codigo_formateado: string | null;
    fecha_emision: string;
    base_imponible: number;
    total_iva: number;
    total_recargo: number;
    total_irpf: number;
    total: number;
  }[];
  kpis: {
    pendienteCobro: number;
    saldoBancos: number;
    ivaRepercutido: number;
    ivaSoportado: number;
    resultado303: number;
    baseVentas: number;
    baseGastos: number;
    rendimientoNeto: number;
    irpfRetenidoVentas: number;
  };
}

function vencEstadoVariant(e: string): StatusVariant {
  if (e === "cobrado") return "pagada";
  if (e === "parcial") return "parcial";
  if (e === "vencido" || e === "impagado") return "vencida";
  return "borrador";
}

export function FinanzasView({
  vencimientos,
  gastos,
  cuentas,
  facturas,
  kpis,
}: FinanzasViewProps) {
  const [isPending, startTransition] = React.useTransition();
  const [openGasto, setOpenGasto] = React.useState(false);
  const [openCuenta, setOpenCuenta] = React.useState(false);
  const [cobroVenc, setCobroVenc] = React.useState<Tables<"vencimientos"> | null>(null);

  // Form cobro
  const [cobroImporte, setCobroImporte] = React.useState("");
  const [cobroFecha, setCobroFecha] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [cobroRef, setCobroRef] = React.useState("");

  // Form gasto
  const [gProv, setGProv] = React.useState("");
  const [gNif, setGNif] = React.useState("");
  const [gCat, setGCat] = React.useState("Suministros");
  const [gFecha, setGFecha] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [gBase, setGBase] = React.useState("0");
  const [gIva, setGIva] = React.useState("21");
  const [gDeducible, setGDeducible] = React.useState(true);

  // Form cuenta
  const [cNombre, setCNombre] = React.useState("");
  const [cIban, setCIban] = React.useState("");
  const [cSaldo, setCSaldo] = React.useState("0");

  function openCobro(v: Tables<"vencimientos">) {
    setCobroVenc(v);
    setCobroImporte(String(Math.max(0, v.importe - v.importe_pagado).toFixed(2)));
    setCobroRef("");
  }

  function handleCobro(e: React.FormEvent) {
    e.preventDefault();
    if (!cobroVenc) return;
    startTransition(async () => {
      const res = await registrarCobroPago({
        vencimiento_id: cobroVenc.id,
        importe: Number(cobroImporte),
        fecha: cobroFecha,
        referencia: cobroRef || null,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Cobro registrado");
        setCobroVenc(null);
      }
    });
  }

  function handleGasto(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearGasto({
        proveedor_nombre: gProv,
        proveedor_nif: gNif || null,
        categoria: gCat,
        fecha: gFecha,
        base_imponible: Number(gBase),
        iva_pct: Number(gIva),
        irpf_pct: 0,
        iva_deducible: gDeducible,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Gasto registrado");
        setOpenGasto(false);
        setGProv("");
        setGBase("0");
      }
    });
  }

  function handleCuenta(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearCuentaBancaria({
        nombre: cNombre,
        iban: cIban,
        saldo_inicial: Number(cSaldo || 0),
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Cuenta bancaria creada");
        setOpenCuenta(false);
        setCNombre("");
        setCIban("");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Administración y finanzas</h1>
          <p className="text-sm text-muted-foreground">
            Vencimientos, cobros, gastos, tesorería y libros de IVA (ayuda para gestoría).
          </p>
        </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/finanzas/contabilidad" />}
            >
              <BookOpen className="mr-1.5 h-4 w-4" />
              Contabilidad PGC
            </Button>
            <Button variant="outline" size="sm" onClick={() => setOpenCuenta(true)}>
              <Landmark className="mr-1.5 h-4 w-4" />
              Nueva cuenta
            </Button>
            <Button size="sm" onClick={() => setOpenGasto(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Registrar gasto
            </Button>
          </div>
        </div>

        {/* KPIs Tesorería y Fiscal */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pendiente de cobro
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {formatCurrency(kpis.pendienteCobro)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                IVA repercutido
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {formatCurrency(kpis.ivaRepercutido)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                IVA soportado deducible
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {formatCurrency(kpis.ivaSoportado)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Resultado orientativo Mod. 303
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {formatCurrency(kpis.resultado303)}
              </p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="vencimientos" className="space-y-4">
          <TabsList>
            <TabsTrigger value="vencimientos">
              Vencimientos y cobros ({vencimientos.length})
            </TabsTrigger>
            <TabsTrigger value="gastos">Gastos ({gastos.length})</TabsTrigger>
            <TabsTrigger value="fiscal">Libros de IVA y Mod. 303/130</TabsTrigger>
            <TabsTrigger value="bancos">Cuentas bancarias ({cuentas.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="vencimientos">
            <Card>
              <CardContent className="pt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Vencimiento</TableHead>
                      <TableHead className="text-right">Importe</TableHead>
                      <TableHead className="text-right">Cobrado</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vencimientos.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-medium">{v.concepto}</TableCell>
                        <TableCell className="tabular-nums">{v.fecha_vencimiento}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(v.importe)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(v.importe_pagado)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            status={vencEstadoVariant(v.estado)}
                            label={v.estado}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          {v.estado !== "cobrado" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openCobro(v)}
                            >
                              <Banknote className="mr-1 h-3.5 w-3.5" />
                              Cobrar
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gastos">
            <Card>
              <CardContent className="pt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Proveedor</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Base</TableHead>
                      <TableHead className="text-right">IVA</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gastos.map((g) => (
                      <TableRow key={g.id}>
                        <TableCell className="font-medium">{g.proveedor_nombre}</TableCell>
                        <TableCell>{g.categoria}</TableCell>
                        <TableCell className="tabular-nums">{g.fecha}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(g.base_imponible)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(g.cuota_iva)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatCurrency(g.total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fiscal" className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Receipt className="h-4 w-4" />
                  Resumen orientativo Modelo 303 y 130
                </CardTitle>
                <CardDescription>
                  Datos de apoyo para revisión y presentación por tu gestoría.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span>Base facturas emitidas (ventas)</span>
                  <span className="font-medium">{formatCurrency(kpis.baseVentas)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Base gastos deducibles</span>
                  <span className="font-medium">{formatCurrency(kpis.baseGastos)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <span>Rendimiento neto (Mod. 130)</span>
                  <span>{formatCurrency(kpis.rendimientoNeto)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Retenciones IRPF soportadas en ventas</span>
                  <span>{formatCurrency(kpis.irpfRetenidoVentas)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <span>Liquidación IVA (Mod. 303)</span>
                  <span>{formatCurrency(kpis.resultado303)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Libro de IVA repercutido ({facturas.length} facturas emitidas)
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y text-sm tabular-nums">
                {facturas.slice(0, 10).map((f) => (
                  <div key={f.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-mono text-xs font-medium">{f.codigo_formateado}</p>
                      <p className="text-xs text-muted-foreground">{f.fecha_emision}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{formatCurrency(f.total)}</p>
                      <p className="text-xs text-muted-foreground">
                        IVA {formatCurrency(f.total_iva)}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bancos">
            <Card>
              <CardContent className="divide-y pt-6">
                {cuentas.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-medium">{c.nombre}</p>
                      <p className="font-mono text-xs text-muted-foreground">{c.iban}</p>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(c.saldo_inicial)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Sheet registrar cobro */}
        <FormSheet
          open={Boolean(cobroVenc)}
          onOpenChange={(o) => !o && setCobroVenc(null)}
          title="Registrar cobro"
          description={cobroVenc?.concepto}
        >
          <form onSubmit={handleCobro} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cob-imp">Importe (EUR)</Label>
              <Input
                id="cob-imp"
                type="number"
                step="0.01"
                className="tabular-nums"
                value={cobroImporte}
                onChange={(e) => setCobroImporte(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cob-fecha">Fecha</Label>
              <Input
                id="cob-fecha"
                type="date"
                value={cobroFecha}
                onChange={(e) => setCobroFecha(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cob-ref">Referencia bancaria</Label>
              <Input
                id="cob-ref"
                value={cobroRef}
                onChange={(e) => setCobroRef(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCobroVenc(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Guardando..." : "Confirmar cobro"}
              </Button>
            </div>
          </form>
        </FormSheet>

        {/* Sheet nuevo gasto */}
        <FormSheet open={openGasto} onOpenChange={setOpenGasto} title="Registrar gasto">
          <form onSubmit={handleGasto} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="g-prov">Proveedor *</Label>
              <Input
                id="g-prov"
                value={gProv}
                onChange={(e) => setGProv(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="g-nif">NIF proveedor</Label>
                <Input id="g-nif" value={gNif} onChange={(e) => setGNif(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="g-fecha">Fecha</Label>
                <Input
                  id="g-fecha"
                  type="date"
                  value={gFecha}
                  onChange={(e) => setGFecha(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-cat">Categoría</Label>
              <Input id="g-cat" value={gCat} onChange={(e) => setGCat(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="g-base">Base imponible</Label>
                <Input
                  id="g-base"
                  type="number"
                  step="0.01"
                  className="tabular-nums"
                  value={gBase}
                  onChange={(e) => setGBase(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="g-iva">IVA (%)</Label>
                <Input
                  id="g-iva"
                  type="number"
                  step="0.01"
                  className="tabular-nums"
                  value={gIva}
                  onChange={(e) => setGIva(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <Label htmlFor="g-ded">IVA deducible</Label>
              <Switch
                id="g-ded"
                checked={gDeducible}
                onCheckedChange={setGDeducible}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpenGasto(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Guardando..." : "Guardar gasto"}
              </Button>
            </div>
          </form>
        </FormSheet>

        {/* Sheet cuenta bancaria */}
        <FormSheet open={openCuenta} onOpenChange={setOpenCuenta} title="Nueva cuenta bancaria">
          <form onSubmit={handleCuenta} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cb-nombre">Nombre *</Label>
              <Input
                id="cb-nombre"
                value={cNombre}
                onChange={(e) => setCNombre(e.target.value)}
                placeholder="Cuenta principal CaixaBank"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cb-iban">IBAN *</Label>
              <Input
                id="cb-iban"
                value={cIban}
                onChange={(e) => setCIban(e.target.value)}
                placeholder="ES9121000418450200051332"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cb-saldo">Saldo inicial</Label>
              <Input
                id="cb-saldo"
                type="number"
                step="0.01"
                className="tabular-nums"
                value={cSaldo}
                onChange={(e) => setCSaldo(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpenCuenta(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Guardando..." : "Guardar cuenta"}
              </Button>
            </div>
          </form>
        </FormSheet>
      </div>
      );
}
