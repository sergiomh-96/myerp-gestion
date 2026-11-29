"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRightCircle,
  CheckCircle2,
  FileDown,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/layout/status-badge";
import { formatCurrency } from "@/lib/math/money";
import {
  anadirLineaDocumento,
  convertirDocumento,
  eliminarLineaDocumento,
  emitirFactura,
} from "@/modules/ventas/actions/ventas";

interface DocumentoEditorViewProps {
  documento: Tables<"documentos_venta">;
  lineas: Tables<"documento_lineas">[];
  impuestos: Tables<"documento_impuestos">[];
  registroFacturacion: Tables<"registros_facturacion"> | null;
  cliente: { id: string; nombre: string; nif: string | null; email: string | null } | null;
  emisor: Tables<"emisores"> | null;
  articulos: { id: string; referencia: string; nombre: string; precio_venta: number; unidad: string }[];
  puedeEmitir: boolean;
}

export function DocumentoEditorView({
  documento,
  lineas,
  impuestos,
  registroFacturacion,
  cliente,
  emisor,
  articulos,
  puedeEmitir,
}: DocumentoEditorViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const esFactura =
    documento.tipo === "factura" ||
    documento.tipo === "rectificativa" ||
    documento.tipo === "simplificada";
  const inmutable = esFactura && (documento.estado === "emitida" || documento.estado === "anulada");

  const [articuloId, setArticuloId] = React.useState("");
  const [descripcion, setDescripcion] = React.useState("");
  const [cantidad, setCantidad] = React.useState("1");
  const [precio, setPrecio] = React.useState("0");
  const [descuento, setDescuento] = React.useState("0");
  const [ivaPct, setIvaPct] = React.useState("21");
  const [recargoPct, setRecargoPct] = React.useState(
    documento.regimen_fiscal === "recargo_equivalencia" ? "5.2" : "0",
  );

  function handleSelectArticulo(id: string | null) {
    if (!id || id === "custom") {
      setArticuloId("");
      return;
    }
    setArticuloId(id);
    const art = articulos.find((a) => a.id === id);
    if (art) {
      setDescripcion(`${art.referencia} — ${art.nombre}`);
      setPrecio(String(art.precio_venta));
    }
  }

  function handleAddLinea(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await anadirLineaDocumento({
        documento_id: documento.id,
        articulo_id: articuloId || null,
        descripcion,
        cantidad: Number(cantidad),
        unidad: "ud",
        precio_unitario: Number(precio),
        descuento_pct: Number(descuento || 0),
        iva_pct: Number(ivaPct || 0),
        recargo_pct:
          documento.regimen_fiscal === "recargo_equivalencia"
            ? Number(recargoPct || 0)
            : 0,
        es_opcional: false,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Línea añadida y totales recalculados");
        setDescripcion("");
        setCantidad("1");
        setPrecio("0");
        setDescuento("0");
      }
    });
  }

  function handleDeleteLinea(lineaId: string) {
    startTransition(async () => {
      const res = await eliminarLineaDocumento({
        linea_id: lineaId,
        documento_id: documento.id,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Línea eliminada");
    });
  }

  function handleEmitir() {
    startTransition(async () => {
      const res = await emitirFactura({ documento_id: documento.id });
      if (!res.success) toast.error(res.error);
      else toast.success(`Factura ${res.data.codigo_formateado} emitida y bloqueada`);
    });
  }

  function handleConvertir(tipoDestino: "pedido" | "albaran" | "factura") {
    startTransition(async () => {
      const res = await convertirDocumento({
        origen_id: documento.id,
        tipo_destino: tipoDestino,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(`Convertido a ${tipoDestino}`);
        router.push(`/ventas/${res.data.nuevoDocumentoId}`);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/ventas"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a ventas
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold capitalize">
              {documento.tipo}{" "}
              <span className="font-mono text-lg text-muted-foreground">
                {documento.codigo_formateado ?? "BORRADOR"}
              </span>
            </h1>
            <StatusBadge
              status={inmutable ? "emitida" : "borrador"}
              label={documento.estado}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href={`/api/documentos/${documento.id}/pdf`}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <FileDown className="mr-1.5 h-4 w-4" />
            Ver PDF
          </Button>

          {inmutable ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={
                <a
                  href={`/api/documentos/${documento.id}/facturae`}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              XML Facturae
            </Button>
          ) : null}

          {documento.tipo === "presupuesto" ? (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleConvertir("pedido")}
                disabled={isPending}
              >
                <ArrowRightCircle className="mr-1.5 h-4 w-4" />
                A pedido
              </Button>
              <Button
                size="sm"
                onClick={() => handleConvertir("factura")}
                disabled={isPending}
              >
                <ArrowRightCircle className="mr-1.5 h-4 w-4" />
                Convertir a factura
              </Button>
            </>
          ) : null}

          {documento.tipo === "pedido" ? (
            <Button
              size="sm"
              onClick={() => handleConvertir("factura")}
              disabled={isPending}
            >
              <ArrowRightCircle className="mr-1.5 h-4 w-4" />
              Facturar pedido
            </Button>
          ) : null}

          {esFactura && !inmutable && puedeEmitir ? (
            <Button
              size="sm"
              onClick={handleEmitir}
              disabled={isPending || lineas.length === 0}
              data-testid="emitir-factura-button"
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              Emitir factura
            </Button>
          ) : null}
        </div>
      </div>

      {/* Layout Holded: izquierda contenido y líneas, derecha resumen fiscal */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap justify-between gap-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Emisor</p>
                  <p className="font-medium">{emisor?.nombre_fiscal ?? "—"}</p>
                  <p className="font-mono text-xs text-muted-foreground">{emisor?.nif}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Cliente</p>
                  <p className="font-medium">{cliente?.nombre ?? "Sin cliente"}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {cliente?.nif ?? "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Fecha</p>
                  <p className="font-medium tabular-nums">{documento.fecha_emision}</p>
                </div>
              </div>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Líneas del documento</CardTitle>
              {inmutable ? (
                <CardDescription className="flex items-center gap-1.5 text-amber-700">
                  <Lock className="h-3.5 w-3.5" />
                  Factura emitida e inmutable según normativa fiscal. Para rectificar, crea una factura rectificativa.
                </CardDescription>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descripción</TableHead>
                      <TableHead className="text-right">Cant.</TableHead>
                      <TableHead className="text-right">Precio</TableHead>
                      <TableHead className="text-right">Dto.</TableHead>
                      <TableHead className="text-right">IVA</TableHead>
                      <TableHead className="text-right">Base</TableHead>
                      {!inmutable ? <TableHead /> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lineas.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="font-medium">{l.descripcion}</TableCell>
                        <TableCell className="text-right tabular-nums">{l.cantidad}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(l.precio_unitario)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {l.descuento_pct}%
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {l.iva_pct}%
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatCurrency(l.base_linea)}
                        </TableCell>
                        {!inmutable ? (
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteLinea(l.id)}
                              disabled={isPending}
                            >
                              <Trash2 className="h-4 w-4 text-rose-600" />
                            </Button>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {!inmutable ? (
                <form onSubmit={handleAddLinea} className="space-y-3 border-t pt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0 space-y-1">
                      <Label className="text-xs">Artículo del catálogo (opcional)</Label>
                      <Select
                        value={articuloId || "custom"}
                        onValueChange={handleSelectArticulo}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Línea libre" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="custom">Línea libre</SelectItem>
                          {articulos.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              {a.referencia} — {a.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <Label className="text-xs">Descripción *</Label>
                      <Input
                        value={descripcion}
                        onChange={(e) => setDescripcion(e.target.value)}
                        placeholder="Concepto..."
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-5">
                    <div className="space-y-1">
                      <Label className="text-xs">Cant.</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        className="tabular-nums"
                        value={cantidad}
                        onChange={(e) => setCantidad(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Precio</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        className="tabular-nums"
                        value={precio}
                        onChange={(e) => setPrecio(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Dto. %</Label>
                      <Input
                        type="number"
                        step="0.01"
                        className="tabular-nums"
                        value={descuento}
                        onChange={(e) => setDescuento(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">IVA %</Label>
                      <Input
                        type="number"
                        step="0.01"
                        className="tabular-nums"
                        value={ivaPct}
                        onChange={(e) => setIvaPct(e.target.value)}
                      />
                    </div>
                    {documento.regimen_fiscal === "recargo_equivalencia" ? (
                      <div className="space-y-1">
                        <Label className="text-xs">RE %</Label>
                        <Input
                          type="number"
                          step="0.01"
                          className="tabular-nums"
                          value={recargoPct}
                          onChange={(e) => setRecargoPct(e.target.value)}
                        />
                      </div>
                    ) : null}
                  </div>

                  <Button size="sm" type="submit" disabled={isPending}>
                    <Plus className="mr-1 h-4 w-4" />
                    Añadir línea
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Panel derecho: resumen fiscal */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resumen fiscal</CardTitle>
              <CardDescription className="capitalize">
                Régimen: {documento.regimen_fiscal.replace("_", " ")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal bruto</span>
                <span>{formatCurrency(documento.subtotal_bruto)}</span>
              </div>
              {documento.total_descuento > 0 ? (
                <div className="flex justify-between text-emerald-700">
                  <span>Descuentos</span>
                  <span>-{formatCurrency(documento.total_descuento)}</span>
                </div>
              ) : null}
              <div className="flex justify-between font-medium">
                <span>Base imponible</span>
                <span>{formatCurrency(documento.base_imponible)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IVA</span>
                <span>{formatCurrency(documento.total_iva)}</span>
              </div>
              {documento.total_recargo > 0 ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Recargo equivalencia</span>
                  <span>{formatCurrency(documento.total_recargo)}</span>
                </div>
              ) : null}
              {documento.total_irpf > 0 ? (
                <div className="flex justify-between text-amber-700">
                  <span>Retención IRPF ({documento.irpf_pct}%)</span>
                  <span>-{formatCurrency(documento.total_irpf)}</span>
                </div>
              ) : null}

              <div className="flex justify-between border-t pt-3 text-lg font-bold">
                <span>Total</span>
                <span>{formatCurrency(documento.total)}</span>
              </div>

              {impuestos.length > 0 ? (
                <div className="mt-4 space-y-1 border-t pt-3 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">Desglose por tipo</p>
                  {impuestos.map((imp) => (
                    <div key={imp.id} className="flex justify-between">
                      <span>
                        IVA {imp.iva_pct}% (base {formatCurrency(imp.base_imponible)})
                      </span>
                      <span>{formatCurrency(imp.cuota_iva)}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {registroFacturacion ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Registro encadenado</CardTitle>
                <CardDescription>Preparado para Verifactu</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                <p>
                  <span className="text-muted-foreground">Secuencia:</span>{" "}
                  <span className="font-mono">#{registroFacturacion.secuencia}</span>
                </p>
                <p className="break-all font-mono text-[11px] text-muted-foreground">
                  SHA-256: {registroFacturacion.hash_actual}
                </p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
