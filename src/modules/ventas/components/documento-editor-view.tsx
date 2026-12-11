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
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { getClausulaPorTipo, getPieLegalEfectivo } from "@/lib/constants/legal-texts";
import { calculateMarginPercent } from "@/lib/math/bom";
import { formatCurrency } from "@/lib/math/money";
import {
  convertirDocumento,
  eliminarDocumentoVenta,
  emitirFactura,
  guardarLineasDocumento,
} from "@/modules/ventas/actions/ventas";

interface DocumentoEditorViewProps {
  documento: Tables<"documentos_venta">;
  lineas: Tables<"documento_lineas">[];
  impuestos: Tables<"documento_impuestos">[];
  registroFacturacion: Tables<"registros_facturacion"> | null;
  cliente: { id: string; nombre: string; nif: string | null; email: string | null } | null;
  emisor: Tables<"emisores"> | null;
  emisorLogoUrl?: string | null;
  articulos: {
    id: string;
    referencia: string;
    nombre: string;
    precio_venta: number;
    unidad: string;
    coste_unitario?: number;
  }[];
  puedeVerCostes?: boolean;
  puedeEmitir: boolean;
  puedeBorrar: boolean;
}

interface EditableDocRow {
  key: string;
  id?: string;
  articulo_id: string;
  descripcion: string;
  cantidad: string;
  unidad: string;
  precio_unitario: string;
  descuento_pct: string;
  iva_pct: string;
}

const MIN_DOC_ROWS = 10;

function buildInitialDocRows(
  lineas: Tables<"documento_lineas">[],
): EditableDocRow[] {
  const rows: EditableDocRow[] = lineas.map((l, idx) => ({
    key: `line-${l.id}-${idx}`,
    id: l.id,
    articulo_id: l.articulo_id ?? "",
    descripcion: l.descripcion,
    cantidad: String(l.cantidad),
    unidad: l.unidad || "ud",
    precio_unitario: String(l.precio_unitario),
    descuento_pct: String(l.descuento_pct),
    iva_pct: String(l.iva_pct),
  }));
  while (rows.length < MIN_DOC_ROWS) {
    rows.push({
      key: `empty-${rows.length}`,
      articulo_id: "",
      descripcion: "",
      cantidad: "1",
      unidad: "ud",
      precio_unitario: "0",
      descuento_pct: "0",
      iva_pct: "21",
    });
  }
  return rows;
}

export function DocumentoEditorView({
  documento,
  lineas,
  impuestos,
  registroFacturacion,
  cliente,
  emisor,
  emisorLogoUrl,
  articulos,
  puedeVerCostes,
  puedeEmitir,
  puedeBorrar,
}: DocumentoEditorViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const esFactura =
    documento.tipo === "factura" ||
    documento.tipo === "rectificativa" ||
    documento.tipo === "simplificada";
  const inmutable = esFactura && (documento.estado === "emitida" || documento.estado === "anulada");
  const mostrarCostes = documento.tipo === "presupuesto" && Boolean(puedeVerCostes);

  const artMap = React.useMemo(
    () => new Map(articulos.map((a) => [a.id, a])),
    [articulos],
  );
  const docSyncKey = `${documento.id}:${lineas.map((l) => `${l.id}-${l.cantidad}-${l.precio_unitario}-${l.descuento_pct}-${l.iva_pct}`).join(",")}`;
  const [prevDocSyncKey, setPrevDocSyncKey] = React.useState(docSyncKey);
  const [rows, setRows] = React.useState<EditableDocRow[]>(() =>
    buildInitialDocRows(lineas),
  );
  const rowSeqRef = React.useRef(100);

  if (docSyncKey !== prevDocSyncKey) {
    setPrevDocSyncKey(docSyncKey);
    setRows(buildInitialDocRows(lineas));
  }

  // Cálculo en vivo de coste total y margen global para presupuestos (solo pantalla, no PDF)
  const resumenCostes = React.useMemo(() => {
    if (!mostrarCostes) return { totalCoste: 0, baseTotal: 0, margenPct: null as number | null };
    let totalCoste = 0;
    let baseTotal = 0;
    for (const r of rows) {
      const hasContent = Boolean(r.articulo_id) || r.descripcion.trim().length > 0;
      if (!hasContent) continue;
      const cantNum = Number(r.cantidad || 0);
      const precioNum = Number(r.precio_unitario || 0);
      const dtoNum = Number(r.descuento_pct || 0);
      if (Number.isNaN(cantNum) || Number.isNaN(precioNum) || Number.isNaN(dtoNum)) continue;
      baseTotal += cantNum * precioNum * (1 - dtoNum / 100);
      const art = r.articulo_id ? artMap.get(r.articulo_id) : undefined;
      const costeUnit = art?.coste_unitario ?? 0;
      totalCoste += costeUnit * cantNum;
    }
    const margenDec = calculateMarginPercent(baseTotal, totalCoste);
    return {
      totalCoste,
      baseTotal,
      margenPct: margenDec ? margenDec.toNumber() : null,
    };
  }, [mostrarCostes, rows, artMap]);

  function handleSelectArticuloRow(key: string, id: string | null) {
    if (!id || id === "none") {
      setRows((prev) =>
        prev.map((r) => (r.key === key ? { ...r, articulo_id: "" } : r)),
      );
      return;
    }
    const art = artMap.get(id);
    setRows((prev) =>
      prev.map((r) =>
        r.key === key
          ? {
              ...r,
              articulo_id: id,
              descripcion: art ? art.nombre : r.descripcion,
              precio_unitario: art ? String(art.precio_venta) : r.precio_unitario,
              unidad: art ? art.unidad : r.unidad,
            }
          : r,
      ),
    );
  }

  function handleUpdateRow(key: string, patch: Partial<EditableDocRow>) {
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );
  }

  function handleAddRow() {
    rowSeqRef.current += 1;
    setRows((prev) => [
      ...prev,
      {
        key: `extra-${rowSeqRef.current}`,
        articulo_id: "",
        descripcion: "",
        cantidad: "1",
        unidad: "ud",
        precio_unitario: "0",
        descuento_pct: "0",
        iva_pct: "21",
      },
    ]);
  }

  function handleClearOrRemoveRow(key: string) {
    setRows((prev) => {
      if (prev.length > MIN_DOC_ROWS) {
        return prev.filter((r) => r.key !== key);
      }
      return prev.map((r) =>
        r.key === key
          ? {
              key: r.key,
              articulo_id: "",
              descripcion: "",
              cantidad: "1",
              unidad: "ud",
              precio_unitario: "0",
              descuento_pct: "0",
              iva_pct: "21",
            }
          : r,
      );
    });
  }

  function handleGuardarLineas() {
    const recargoDefault =
      documento.regimen_fiscal === "recargo_equivalencia" ? 5.2 : 0;
    const lineasValidas = rows
      .filter((r) => r.descripcion.trim().length > 0 || Boolean(r.articulo_id))
      .map((r, idx) => {
        const art = r.articulo_id ? artMap.get(r.articulo_id) : undefined;
        return {
          id: r.id,
          articulo_id: r.articulo_id || null,
          descripcion: r.descripcion.trim() || art?.nombre || "Artículo",
          cantidad: Number(r.cantidad || 1),
          unidad: r.unidad || art?.unidad || "ud",
          precio_unitario: Number(r.precio_unitario || 0),
          descuento_pct: Number(r.descuento_pct || 0),
          iva_pct: Number(r.iva_pct || 0),
          recargo_pct: recargoDefault,
          orden: idx,
        };
      });

    startTransition(async () => {
      const res = await guardarLineasDocumento({
        documento_id: documento.id,
        lineas: lineasValidas,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Líneas guardadas y totales recalculados");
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

  function handleDeleteDoc() {
    startTransition(async () => {
      const res = await eliminarDocumentoVenta({ documento_id: documento.id });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Documento eliminado");
        setConfirmDelete(false);
        router.push("/ventas");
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
          {puedeBorrar && !esFactura ? (
            <Button
              variant="outline"
              size="sm"
              className="text-rose-600 hover:text-rose-700"
              disabled={isPending}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Eliminar
            </Button>
          ) : null}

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
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3">
                  {emisorLogoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={emisorLogoUrl}
                      alt={emisor?.nombre_fiscal ?? "Logo emisor"}
                      className="h-10 max-w-[120px] rounded border bg-background object-contain p-1"
                    />
                  ) : null}
                  <div>
                    <p className="text-xs text-muted-foreground">Emisor</p>
                    <p className="font-medium">{emisor?.nombre_fiscal ?? "—"}</p>
                    <p className="font-mono text-xs text-muted-foreground">{emisor?.nif}</p>
                  </div>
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
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Líneas del documento</CardTitle>
                {inmutable ? (
                  <CardDescription className="flex items-center gap-1.5 text-amber-700">
                    <Lock className="h-3.5 w-3.5" />
                    Factura emitida e inmutable según normativa fiscal. Para rectificar, crea una factura rectificativa.
                  </CardDescription>
                ) : null}
              </div>
              {!inmutable ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddRow}
                    disabled={isPending}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir fila
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleGuardarLineas}
                    disabled={isPending}
                  >
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    {isPending ? "Guardando..." : "Guardar líneas"}
                  </Button>
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-44">Referencia</TableHead>
                      <TableHead className="min-w-44">Descripción</TableHead>
                      <TableHead className="w-24 text-right">Cantidad</TableHead>
                      <TableHead className="w-28 text-right">Precio</TableHead>
                      <TableHead className="w-24 text-right">Descuento</TableHead>
                      <TableHead className="w-20 text-right">IVA</TableHead>
                      <TableHead className="w-28 text-right">Base</TableHead>
                      {mostrarCostes ? (
                        <TableHead className="w-32 text-right italic text-slate-400 dark:text-slate-500">
                          Coste
                        </TableHead>
                      ) : null}
                      {!inmutable ? <TableHead className="w-10" /> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inmutable
                      ? lineas.map((l) => {
                          const art = l.articulo_id ? artMap.get(l.articulo_id) : undefined;
                          return (
                            <TableRow key={l.id}>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {art?.referencia ?? "—"}
                              </TableCell>
                              <TableCell className="font-medium">{l.descripcion}</TableCell>
                              <TableCell className="text-right tabular-nums">
                                {l.cantidad}
                              </TableCell>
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
                            </TableRow>
                          );
                        })
                      : rows.map((row) => {
                          const art = row.articulo_id
                            ? artMap.get(row.articulo_id)
                            : undefined;
                          const hasContent =
                            Boolean(row.articulo_id) ||
                            row.descripcion.trim().length > 0;
                          const cantNum = Number(row.cantidad || 0);
                          const precioNum = Number(row.precio_unitario || 0);
                          const dtoNum = Number(row.descuento_pct || 0);
                          const baseCalc =
                            hasContent &&
                            !Number.isNaN(cantNum) &&
                            !Number.isNaN(precioNum) &&
                            !Number.isNaN(dtoNum)
                              ? cantNum * precioNum * (1 - dtoNum / 100)
                              : 0;

                          return (
                            <TableRow key={row.key}>
                              <TableCell className="py-1.5">
                                <Select
                                  value={row.articulo_id || "none"}
                                  onValueChange={(v) =>
                                    handleSelectArticuloRow(row.key, v)
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="Sin seleccionar">
                                      {art ? art.referencia : "Sin seleccionar"}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent
                                    align="start"
                                    alignItemWithTrigger={false}
                                    className="w-[calc(var(--anchor-width)*2)] min-w-[26rem]"
                                  >
                                    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 border-b bg-muted/40 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                      <span>Referencia</span>
                                      <span>Descripción</span>
                                    </div>
                                    <SelectItem value="none">
                                      <span className="text-xs text-muted-foreground">
                                        Sin seleccionar (línea libre)
                                      </span>
                                    </SelectItem>
                                    {articulos.map((a) => (
                                      <SelectItem key={a.id} value={a.id}>
                                        <span className="grid w-full min-w-0 grid-cols-[9rem_minmax(0,1fr)] items-center gap-3">
                                          <span className="truncate font-mono text-xs font-medium">
                                            {a.referencia}
                                          </span>
                                          <span className="truncate text-xs text-muted-foreground">
                                            {a.nombre}
                                          </span>
                                        </span>
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell className="py-1.5">
                                <Input
                                  className="h-8 text-xs"
                                  placeholder="Concepto..."
                                  value={row.descripcion}
                                  onChange={(e) =>
                                    handleUpdateRow(row.key, {
                                      descripcion: e.target.value,
                                    })
                                  }
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-right">
                                <Input
                                  type="number"
                                  step="0.0001"
                                  min="0"
                                  disabled={!hasContent}
                                  className="h-8 text-right text-xs tabular-nums"
                                  value={hasContent ? row.cantidad : ""}
                                  placeholder="—"
                                  onChange={(e) =>
                                    handleUpdateRow(row.key, {
                                      cantidad: e.target.value,
                                    })
                                  }
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-right">
                                <Input
                                  type="number"
                                  step="0.0001"
                                  min="0"
                                  disabled={!hasContent}
                                  className="h-8 text-right text-xs tabular-nums"
                                  value={hasContent ? row.precio_unitario : ""}
                                  placeholder="—"
                                  onChange={(e) =>
                                    handleUpdateRow(row.key, {
                                      precio_unitario: e.target.value,
                                    })
                                  }
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-right">
                                <Input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  max="100"
                                  disabled={!hasContent}
                                  className="h-8 text-right text-xs tabular-nums"
                                  value={hasContent ? row.descuento_pct : ""}
                                  placeholder="—"
                                  onChange={(e) =>
                                    handleUpdateRow(row.key, {
                                      descuento_pct: e.target.value,
                                    })
                                  }
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-right">
                                <Input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  max="100"
                                  disabled={!hasContent}
                                  className="h-8 text-right text-xs tabular-nums"
                                  value={hasContent ? row.iva_pct : ""}
                                  placeholder="—"
                                  onChange={(e) =>
                                    handleUpdateRow(row.key, {
                                      iva_pct: e.target.value,
                                    })
                                  }
                                />
                              </TableCell>
                              <TableCell className="py-1.5 text-right text-sm font-medium tabular-nums">
                                {hasContent ? formatCurrency(baseCalc) : "—"}
                              </TableCell>
                              {mostrarCostes ? (
                                <TableCell className="py-1.5 text-right text-xs italic text-slate-400 tabular-nums dark:text-slate-500">
                                  {hasContent && art && (art.coste_unitario ?? 0) > 0 ? (
                                    (() => {
                                      const costeLinea =
                                        (art.coste_unitario ?? 0) *
                                        (Number.isNaN(cantNum) ? 0 : cantNum);
                                      const margenLinea = calculateMarginPercent(
                                        baseCalc,
                                        costeLinea,
                                      );
                                      return (
                                        <div>
                                          <span>{formatCurrency(costeLinea)}</span>
                                          {margenLinea ? (
                                            <span className="ml-1">
                                              ({margenLinea.toFixed(1)}%)
                                            </span>
                                          ) : null}
                                        </div>
                                      );
                                    })()
                                  ) : (
                                    "—"
                                  )}
                                </TableCell>
                              ) : null}
                              <TableCell className="py-1.5 text-right">
                                {hasContent || rows.length > MIN_DOC_ROWS ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    title={
                                      rows.length > MIN_DOC_ROWS
                                        ? "Eliminar fila"
                                        : "Vaciar fila"
                                    }
                                    onClick={() => handleClearOrRemoveRow(row.key)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-rose-600" />
                                  </Button>
                                ) : null}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                  </TableBody>
                </Table>
              </div>

              {!inmutable ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddRow}
                    disabled={isPending}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir fila
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleGuardarLineas}
                    disabled={isPending}
                  >
                    <Save className="mr-1.5 h-4 w-4" />
                    {isPending ? "Guardando..." : "Guardar líneas"}
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-sm font-medium">
                  Textos legales aplicados en este documento
                </CardTitle>
                <CardDescription className="text-xs">
                  Se incluirán automáticamente en el PDF generado.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href="/configuracion/emisores" />}
              >
                Editar en Configuración
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground">
              <div className="rounded-md border bg-muted/20 p-3">
                <p className="mb-1 font-medium capitalize text-foreground">
                  Cláusula específica ({documento.tipo})
                </p>
                <p className="whitespace-pre-line leading-relaxed">
                  {getClausulaPorTipo(emisor?.clausulas_documentos, documento.tipo)}
                </p>
              </div>
              <div className="rounded-md border bg-muted/20 p-3">
                <p className="mb-1 font-medium text-foreground">
                  Pie legal general
                </p>
                <p className="whitespace-pre-line leading-relaxed">
                  {getPieLegalEfectivo(emisor)}
                </p>
              </div>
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

              {mostrarCostes ? (
                <div className="mt-3 space-y-1 border-t pt-3 text-xs italic text-slate-400 dark:text-slate-500">
                  <div className="flex justify-between">
                    <span>Coste total</span>
                    <span>{formatCurrency(resumenCostes.totalCoste)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Margen</span>
                    <span>
                      {resumenCostes.margenPct !== null
                        ? `${resumenCostes.margenPct.toFixed(1)} %`
                        : "—"}
                    </span>
                  </div>
                </div>
              ) : null}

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

      <Dialog
        open={confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">
              Eliminar {documento.tipo}
            </DialogTitle>
            <DialogDescription>
              ¿Seguro que quieres eliminar{" "}
              <span className="font-medium text-foreground capitalize">
                {documento.tipo} {documento.codigo_formateado ?? "BORRADOR"}
              </span>
              ? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDelete(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteDoc}
              disabled={isPending}
            >
              {isPending ? "Eliminando..." : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
