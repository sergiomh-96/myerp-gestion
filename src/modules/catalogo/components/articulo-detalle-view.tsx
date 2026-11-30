"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calculator, CheckCircle2, Copy, ImagePlus, Layers, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/layout/status-badge";
import { formatCurrency } from "@/lib/math/money";
import { calculateMarginPercent } from "@/lib/math/bom";
import {
  activarEscandallo,
  crearEscandallo,
  crearNuevaVersionEscandallo,
  duplicarArticulo,
  eliminarImagenArticulo,
  eliminarVersionEscandallo,
  guardarCosteArticulo,
  guardarEscandalloCompleto,
  guardarVariante,
  recalcularCosteEscandallo,
  subirImagenArticulo,
} from "@/modules/catalogo/actions/catalogo";

interface ArticuloDetalleViewProps {
  articulo: Tables<"articulos">;
  imagenUrl: string | null;
  variantes: Tables<"articulos_variantes">[];
  costeBase: Tables<"articulos_costes"> | null;
  escandallos: Tables<"escandallos">[];
  escandalloActivo: Tables<"escandallos"> | null;
  lineas: {
    id: string;
    componente_articulo_id: string;
    cantidad: number;
    unidad: string;
    merma_pct: number;
    opcional: boolean;
  }[];
  operaciones: {
    id: string;
    nombre: string;
    tiempo_minutos: number;
    coste_hora: number;
  }[];
  dondeSeUsa: {
    escandallo_id: string;
    articulo_padre_id: string;
    referencia_padre: string;
    nombre_padre: string;
    version: number;
    estado: string;
    cantidad: number;
    merma_pct: number;
  }[];
  componentesDisponibles: {
    id: string;
    referencia: string;
    nombre: string;
    descripcion: string | null;
    tipo: string;
    unidad: string;
    coste_compra: number;
  }[];
  puedeVerCostes: boolean;
  puedeEditar: boolean;
}

interface EditableCompRow {
  key: string;
  id?: string;
  componente_articulo_id: string;
  cantidad: string;
  merma_pct: string;
}

interface EditableOpRow {
  key: string;
  id?: string;
  nombre: string;
  tiempo_minutos: string;
  coste_hora: string;
}

const MIN_ESCANDALLO_ROWS = 10;

function buildInitialCompRows(
  lineas: ArticuloDetalleViewProps["lineas"],
): EditableCompRow[] {
  const rows: EditableCompRow[] = lineas.map((l, idx) => ({
    key: `line-${l.id}-${idx}`,
    id: l.id,
    componente_articulo_id: l.componente_articulo_id,
    cantidad: String(l.cantidad),
    merma_pct: String(l.merma_pct),
  }));
  while (rows.length < MIN_ESCANDALLO_ROWS) {
    rows.push({
      key: `empty-${rows.length}`,
      componente_articulo_id: "",
      cantidad: "1",
      merma_pct: "0",
    });
  }
  return rows;
}

function buildInitialOpRows(
  operaciones: ArticuloDetalleViewProps["operaciones"],
): EditableOpRow[] {
  return operaciones.map((op, idx) => ({
    key: `op-${op.id}-${idx}`,
    id: op.id,
    nombre: op.nombre,
    tiempo_minutos: String(op.tiempo_minutos),
    coste_hora: String(op.coste_hora),
  }));
}

export function ArticuloDetalleView({
  articulo,
  imagenUrl,
  variantes,
  costeBase,
  escandallos,
  escandalloActivo,
  lineas,
  operaciones,
  dondeSeUsa,
  componentesDisponibles,
  puedeVerCostes,
  puedeEditar,
}: ArticuloDetalleViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [confirmDeleteVersion, setConfirmDeleteVersion] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState(
    articulo.tipo === "ensamblado" || escandallos.length > 0 ? "escandallo" : "general",
  );

  // Variante nueva
  const [vSku, setVSku] = React.useState("");
  const [vNombre, setVNombre] = React.useState("");
  const [vPrecio, setVPrecio] = React.useState("");

  // Coste de compra
  const [costeInput, setCosteInput] = React.useState(
    String(costeBase?.coste_compra ?? 0),
  );

  // Filas editables del escandallo (mínimo 10 filas vacías por defecto)
  const escSyncKey = `${escandalloActivo?.id ?? "none"}:${lineas.map((l) => `${l.id}-${l.cantidad}-${l.merma_pct}`).join(",")}:${operaciones.map((o) => `${o.id}-${o.tiempo_minutos}-${o.coste_hora}`).join(",")}`;
  const [prevEscSyncKey, setPrevEscSyncKey] = React.useState(escSyncKey);
  const [compRows, setCompRows] = React.useState<EditableCompRow[]>(() =>
    buildInitialCompRows(lineas),
  );
  const [opRows, setOpRows] = React.useState<EditableOpRow[]>(() =>
    buildInitialOpRows(operaciones),
  );
  const rowSeqRef = React.useRef(100);

  if (escSyncKey !== prevEscSyncKey) {
    setPrevEscSyncKey(escSyncKey);
    setCompRows(buildInitialCompRows(lineas));
    setOpRows(buildInitialOpRows(operaciones));
  }

  const compMap = new Map(componentesDisponibles.map((c) => [c.id, c]));
  const costeActual =
    costeBase?.coste_escandallo ?? costeBase?.coste_compra ?? 0;
  const margen = calculateMarginPercent(articulo.precio_venta, costeActual);

  const totalMateriales = compRows.reduce((acc, row) => {
    if (!row.componente_articulo_id) return acc;
    const comp = compMap.get(row.componente_articulo_id);
    if (!comp) return acc;
    const cantNum = Number(row.cantidad || 0);
    if (Number.isNaN(cantNum) || cantNum <= 0) return acc;
    return acc + comp.coste_compra * cantNum;
  }, 0);

  const totalManoObra = opRows.reduce((acc, op) => {
    if (!op.nombre.trim()) return acc;
    const mins = Number(op.tiempo_minutos || 0);
    const costeH = Number(op.coste_hora || 0);
    if (Number.isNaN(mins) || Number.isNaN(costeH)) return acc;
    return acc + (mins / 60) * costeH;
  }, 0);

  function handleAddVariante(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarVariante({
        articulo_id: articulo.id,
        sku: vSku,
        nombre: vNombre,
        precio_venta: vPrecio ? Number(vPrecio) : null,
        atributos: {},
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Variante creada");
        setVSku("");
        setVNombre("");
        setVPrecio("");
      }
    });
  }

  function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      toast.error("La imagen supera el máximo permitido de 1 MB");
      e.target.value = "";
      return;
    }
    const fd = new FormData();
    fd.append("articulo_id", articulo.id);
    fd.append("file", file);
    startTransition(async () => {
      const res = await subirImagenArticulo(fd);
      if (!res.success) toast.error(res.error);
      else toast.success("Imagen guardada en products_images");
    });
  }

  function handleDeleteImage() {
    startTransition(async () => {
      const res = await eliminarImagenArticulo({ articulo_id: articulo.id });
      if (!res.success) toast.error(res.error);
      else toast.success("Imagen eliminada");
    });
  }

  function handleSaveCoste(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarCosteArticulo({
        articulo_id: articulo.id,
        coste_compra: Number(costeInput || 0),
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Coste actualizado");
    });
  }

  function handleCrearEscandallo() {
    startTransition(async () => {
      const res = await crearEscandallo({
        articulo_id: articulo.id,
        cantidad_base: 1,
        coste_indirecto: 0,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Escandallo V1 creado en borrador");
        setActiveTab("escandallo");
        router.replace(`/catalogo/${articulo.id}?escandallo=${res.data.id}`);
      }
    });
  }

  function handleAddCompRow() {
    rowSeqRef.current += 1;
    setCompRows((prev) => [
      ...prev,
      {
        key: `extra-${rowSeqRef.current}`,
        componente_articulo_id: "",
        cantidad: "1",
        merma_pct: "0",
      },
    ]);
  }

  function handleUpdateCompRow(
    key: string,
    patch: Partial<EditableCompRow>,
  ) {
    setCompRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function handleClearOrRemoveCompRow(key: string) {
    setCompRows((prev) => {
      if (prev.length > MIN_ESCANDALLO_ROWS) {
        return prev.filter((r) => r.key !== key);
      }
      return prev.map((r) =>
        r.key === key
          ? {
              key: r.key,
              componente_articulo_id: "",
              cantidad: "1",
              merma_pct: "0",
            }
          : r,
      );
    });
  }

  function handleAddOpRow() {
    rowSeqRef.current += 1;
    setOpRows((prev) => [
      ...prev,
      {
        key: `op-new-${rowSeqRef.current}`,
        nombre: "",
        tiempo_minutos: "15",
        coste_hora: "20",
      },
    ]);
  }

  function handleUpdateOpRow(key: string, patch: Partial<EditableOpRow>) {
    setOpRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function handleRemoveOpRow(key: string) {
    setOpRows((prev) => prev.filter((r) => r.key !== key));
  }

  function handleGuardarEscandallo() {
    if (!escandalloActivo) return;
    const lineasValidas = compRows
      .filter((r) => Boolean(r.componente_articulo_id))
      .map((r, idx) => {
        const comp = compMap.get(r.componente_articulo_id);
        return {
          id: r.id,
          componente_articulo_id: r.componente_articulo_id,
          cantidad: Number(r.cantidad || 1),
          unidad: comp?.unidad ?? "ud",
          merma_pct: Number(r.merma_pct || 0),
          orden: idx,
        };
      });

    const operacionesValidas = opRows
      .filter((o) => o.nombre.trim().length > 0)
      .map((o, idx) => ({
        id: o.id,
        nombre: o.nombre.trim(),
        tiempo_minutos: Number(o.tiempo_minutos || 0),
        coste_hora: Number(o.coste_hora || 0),
        orden: idx,
      }));

    startTransition(async () => {
      const res = await guardarEscandalloCompleto({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
        lineas: lineasValidas,
        operaciones: operacionesValidas,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Escandallo guardado");
    });
  }

  function handleRecalcularCoste() {
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await recalcularCosteEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else if (res.data) {
        toast.success(
          `Coste calculado: ${formatCurrency(res.data.coste_unitario)} (mat: ${formatCurrency(res.data.coste_materiales)}, ops: ${formatCurrency(res.data.coste_operaciones)})`,
        );
      }
    });
  }

  function handleActivar() {
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await activarEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Escandallo marcado como vigente");
    });
  }

  function handleNuevaVersion() {
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await crearNuevaVersionEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Nueva versión creada en borrador");
        setActiveTab("escandallo");
        if (res.data.nuevoEscandalloId) {
          router.replace(`/catalogo/${articulo.id}?escandallo=${res.data.nuevoEscandalloId}`);
        }
      }
    });
  }

  function handleEliminarVersion() {
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await eliminarVersionEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(`Versión V${escandalloActivo.version} eliminada`);
        setConfirmDeleteVersion(false);
        router.replace(`/catalogo/${articulo.id}`);
      }
    });
  }

  function handleDuplicateArticulo() {
    startTransition(async () => {
      const res = await duplicarArticulo({ id: articulo.id });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(`Artículo duplicado: ${res.data.referencia}`);
        router.push(`/catalogo/${res.data.id}`);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/catalogo"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al catálogo
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-medium">
              {articulo.referencia}
            </span>
            <h1 className="text-2xl font-semibold">{articulo.nombre}</h1>
            <StatusBadge status={articulo.activo ? "activo" : "inactivo"} />
          </div>
        </div>
        {puedeEditar ? (
          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleDuplicateArticulo}
          >
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            Duplicar artículo
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Precio de venta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatCurrency(articulo.precio_venta)}
            </p>
          </CardContent>
        </Card>

        {puedeVerCostes ? (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Coste unitario ({costeBase?.coste_escandallo != null ? "escandallo" : "compra"})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tabular-nums">
                  {formatCurrency(costeActual)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Margen teórico
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tabular-nums">
                  {margen ? `${margen.toFixed(1)} %` : "—"}
                </p>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="variantes">Variantes ({variantes.length})</TabsTrigger>
          <TabsTrigger value="escandallo">
            Escandallo / BOM ({escandallos.length})
          </TabsTrigger>
          <TabsTrigger value="donde">Dónde se usa ({dondeSeUsa.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Imagen del producto</CardTitle>
              <CardDescription>
                JPG, PNG o WebP (máx. 1 MB) alojada en Supabase Storage (products_images).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {imagenUrl ? (
                <div className="overflow-hidden rounded-lg border bg-muted/20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagenUrl}
                    alt={articulo.nombre}
                    className="h-48 w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-40 flex-col items-center justify-center rounded-lg border border-dashed text-muted-foreground">
                  <ImagePlus className="mb-2 h-6 w-6" />
                  <span className="text-xs">Sin imagen asignada</span>
                </div>
              )}

              {puedeEditar ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isPending}
                    onChange={handleUploadImage}
                    className="max-w-xs"
                  />
                  {imagenUrl ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={handleDeleteImage}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5 text-rose-600" />
                      Eliminar
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Propiedades</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tipo</span>
                <span className="font-medium capitalize">{articulo.tipo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Unidad</span>
                <span>{articulo.unidad}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Trazabilidad</span>
                <span className="capitalize">{articulo.traza}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Controla stock</span>
                <span>{articulo.controla_stock ? "Sí" : "No"}</span>
              </div>
            </CardContent>
          </Card>

          {puedeVerCostes ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Coste de compra</CardTitle>
                <CardDescription>
                  Solo visible para roles con permiso de costes (protegido por RLS).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveCoste} className="flex items-end gap-2">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="coste-upd">Coste unitario (EUR)</Label>
                    <Input
                      id="coste-upd"
                      type="number"
                      step="0.0001"
                      className="tabular-nums"
                      value={costeInput}
                      onChange={(e) => setCosteInput(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={isPending}>
                    Guardar
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="variantes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Variantes (SKU)</CardTitle>
              <CardDescription>
                Color, voltaje, versión de firmware o formato de empaquetado.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {variantes.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>SKU</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead>PVP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {variantes.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-mono text-xs">{v.sku}</TableCell>
                        <TableCell className="font-medium">{v.nombre}</TableCell>
                        <TableCell className="tabular-nums">
                          {formatCurrency(v.precio_venta ?? articulo.precio_venta)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground">Sin variantes definidas.</p>
              )}

              {puedeEditar ? (
                <form onSubmit={handleAddVariante} className="grid gap-2 border-t pt-4 sm:grid-cols-4">
                  <Input
                    placeholder="SKU (ej. TERM-BLANCO)"
                    value={vSku}
                    onChange={(e) => setVSku(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="Nombre (ej. Blanco 230V)"
                    value={vNombre}
                    onChange={(e) => setVNombre(e.target.value)}
                    required
                  />
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="PVP opcional"
                    className="tabular-nums"
                    value={vPrecio}
                    onChange={(e) => setVPrecio(e.target.value)}
                  />
                  <Button type="submit" disabled={isPending}>
                    <Plus className="mr-1 h-4 w-4" />
                    Añadir variante
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="escandallo" className="space-y-4">
          {!escandalloActivo ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                <Layers className="mb-3 h-8 w-8 text-muted-foreground" />
                <p className="font-medium">Este artículo todavía no tiene escandallo</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Crea una receta multinivel con sus componentes, mermas y operaciones.
                </p>
                {puedeEditar ? (
                  <Button className="mt-4" onClick={handleCrearEscandallo} disabled={isPending}>
                    Crear escandallo V1
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-48">
                    <Select
                      value={escandalloActivo.id}
                      onValueChange={(v) => {
                        if (v && v !== escandalloActivo.id) {
                          router.replace(`/catalogo/${articulo.id}?escandallo=${v}`);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {escandallos.map((e) => (
                          <SelectItem key={e.id} value={e.id}>
                            Versión V{e.version} ({e.estado})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <StatusBadge
                    status={
                      escandalloActivo.estado === "vigente"
                        ? "activo"
                        : escandalloActivo.estado === "borrador"
                          ? "borrador"
                          : "inactivo"
                    }
                    label={escandalloActivo.estado}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {puedeVerCostes ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRecalcularCoste}
                      disabled={isPending}
                    >
                      <Calculator className="mr-1.5 h-4 w-4" />
                      Recalcular coste
                    </Button>
                  ) : null}
                  {puedeEditar && escandalloActivo.estado === "borrador" ? (
                    <Button size="sm" variant="outline" onClick={handleActivar} disabled={isPending}>
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                      Marcar vigente
                    </Button>
                  ) : null}
                  {puedeEditar ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleNuevaVersion}
                      disabled={isPending}
                    >
                      <Copy className="mr-1.5 h-4 w-4" />
                      Nueva versión
                    </Button>
                  ) : null}
                  {puedeEditar ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-rose-600 hover:text-rose-700"
                      onClick={() => setConfirmDeleteVersion(true)}
                      disabled={isPending}
                    >
                      <Trash2 className="mr-1.5 h-4 w-4" />
                      Eliminar versión
                    </Button>
                  ) : null}
                  {puedeEditar ? (
                    <Button
                      size="sm"
                      onClick={handleGuardarEscandallo}
                      disabled={isPending}
                    >
                      <Save className="mr-1.5 h-4 w-4" />
                      {isPending ? "Guardando..." : "Guardar escandallo"}
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* Tabla unificada de componentes y operaciones */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Componentes y operaciones</CardTitle>
                    <CardDescription>
                      Selecciona los artículos de cada fila, indica cantidad y merma, y añade operaciones de mano de obra.
                    </CardDescription>
                  </div>
                  {puedeEditar ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddCompRow}
                      disabled={isPending}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Añadir fila
                    </Button>
                  ) : null}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="overflow-x-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-52">Referencia</TableHead>
                          <TableHead className="min-w-48">Descripción</TableHead>
                          <TableHead className="w-28 text-right">Cantidad</TableHead>
                          <TableHead className="w-24 text-right">Merma %</TableHead>
                          <TableHead className="w-32 text-right">Coste (compra)</TableHead>
                          <TableHead className="w-32 text-right">Coste total</TableHead>
                          {puedeEditar ? <TableHead className="w-10" /> : null}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {compRows.map((row) => {
                          const comp = row.componente_articulo_id
                            ? compMap.get(row.componente_articulo_id)
                            : undefined;
                          const cantNum = Number(row.cantidad || 0);
                          const costeUnit = comp ? comp.coste_compra : 0;
                          const costeTotal =
                            comp && !Number.isNaN(cantNum) ? costeUnit * cantNum : 0;

                          return (
                            <TableRow key={row.key}>
                              <TableCell className="py-1.5">
                                {puedeEditar ? (
                                  <Select
                                    value={row.componente_articulo_id || "none"}
                                    onValueChange={(v) =>
                                      handleUpdateCompRow(row.key, {
                                        componente_articulo_id:
                                          !v || v === "none" ? "" : v,
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue placeholder="Sin seleccionar">
                                        {comp ? comp.referencia : "Sin seleccionar"}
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
                                          Sin seleccionar
                                        </span>
                                      </SelectItem>
                                      {componentesDisponibles.map((c) => (
                                        <SelectItem key={c.id} value={c.id}>
                                          <span className="grid w-full min-w-0 grid-cols-[9rem_minmax(0,1fr)] items-center gap-3">
                                            <span className="truncate font-mono text-xs font-medium">
                                              {c.referencia}
                                            </span>
                                            <span className="truncate text-xs text-muted-foreground">
                                              {c.nombre}
                                            </span>
                                          </span>
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <span className="font-mono text-xs">
                                    {comp?.referencia ?? "—"}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="py-1.5 text-sm">
                                {comp ? (
                                  <div>
                                    <span className="font-medium">{comp.nombre}</span>
                                    {comp.descripcion ? (
                                      <span className="block truncate text-xs text-muted-foreground">
                                        {comp.descripcion}
                                      </span>
                                    ) : null}
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </TableCell>
                              <TableCell className="py-1.5 text-right">
                                {puedeEditar ? (
                                  <Input
                                    type="number"
                                    step="0.0001"
                                    min="0"
                                    disabled={!comp}
                                    className="h-8 text-right text-xs tabular-nums"
                                    value={comp ? row.cantidad : ""}
                                    placeholder="—"
                                    onChange={(e) =>
                                      handleUpdateCompRow(row.key, {
                                        cantidad: e.target.value,
                                      })
                                    }
                                  />
                                ) : (
                                  <span className="tabular-nums">
                                    {comp ? `${row.cantidad} ${comp.unidad}` : "—"}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="py-1.5 text-right">
                                {puedeEditar ? (
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    disabled={!comp}
                                    className="h-8 text-right text-xs tabular-nums"
                                    value={comp ? row.merma_pct : ""}
                                    placeholder="—"
                                    onChange={(e) =>
                                      handleUpdateCompRow(row.key, {
                                        merma_pct: e.target.value,
                                      })
                                    }
                                  />
                                ) : (
                                  <span className="tabular-nums">
                                    {comp ? `${row.merma_pct} %` : "—"}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="py-1.5 text-right text-sm tabular-nums">
                                {puedeVerCostes && comp
                                  ? formatCurrency(costeUnit)
                                  : "—"}
                              </TableCell>
                              <TableCell className="py-1.5 text-right text-sm font-medium tabular-nums">
                                {puedeVerCostes && comp
                                  ? formatCurrency(costeTotal)
                                  : "—"}
                              </TableCell>
                              {puedeEditar ? (
                                <TableCell className="py-1.5 text-right">
                                  {comp || compRows.length > MIN_ESCANDALLO_ROWS ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      title={
                                        compRows.length > MIN_ESCANDALLO_ROWS
                                          ? "Eliminar fila"
                                          : "Vaciar fila"
                                      }
                                      onClick={() => handleClearOrRemoveCompRow(row.key)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-rose-600" />
                                    </Button>
                                  ) : null}
                                </TableCell>
                              ) : null}
                            </TableRow>
                          );
                        })}

                        {/* Separador de Operaciones (mano de obra) dentro de la misma tabla */}
                        <TableRow className="border-t-2 bg-muted/50 hover:bg-muted/50">
                          <TableCell
                            colSpan={puedeEditar ? 7 : 6}
                            className="py-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Operaciones (mano de obra)
                              </span>
                              {puedeEditar ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={handleAddOpRow}
                                  disabled={isPending}
                                >
                                  <Plus className="mr-1 h-3 w-3" />
                                  Añadir operación
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>

                        {opRows.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={puedeEditar ? 7 : 6}
                              className="py-3 text-center text-xs text-muted-foreground"
                            >
                              Sin operaciones de mano de obra añadidas.
                            </TableCell>
                          </TableRow>
                        ) : (
                          opRows.map((op) => {
                            const mins = Number(op.tiempo_minutos || 0);
                            const costeH = Number(op.coste_hora || 0);
                            const opTotal =
                              !Number.isNaN(mins) && !Number.isNaN(costeH)
                                ? (mins / 60) * costeH
                                : 0;

                            return (
                              <TableRow key={op.key} className="bg-muted/15">
                                <TableCell className="py-1.5">
                                  <span className="inline-flex rounded bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                                    MO
                                  </span>
                                </TableCell>
                                <TableCell className="py-1.5">
                                  {puedeEditar ? (
                                    <Input
                                      className="h-8 text-xs"
                                      placeholder="Ej. Montaje, programación firmware..."
                                      value={op.nombre}
                                      onChange={(e) =>
                                        handleUpdateOpRow(op.key, {
                                          nombre: e.target.value,
                                        })
                                      }
                                    />
                                  ) : (
                                    <span className="font-medium">{op.nombre}</span>
                                  )}
                                </TableCell>
                                <TableCell className="py-1.5 text-right">
                                  {puedeEditar ? (
                                    <div className="flex items-center justify-end gap-1">
                                      <Input
                                        type="number"
                                        min="0"
                                        className="h-8 w-20 text-right text-xs tabular-nums"
                                        value={op.tiempo_minutos}
                                        onChange={(e) =>
                                          handleUpdateOpRow(op.key, {
                                            tiempo_minutos: e.target.value,
                                          })
                                        }
                                      />
                                      <span className="text-xs text-muted-foreground">min</span>
                                    </div>
                                  ) : (
                                    <span className="tabular-nums">
                                      {op.tiempo_minutos} min
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell className="py-1.5 text-right text-xs text-muted-foreground">
                                  —
                                </TableCell>
                                <TableCell className="py-1.5 text-right">
                                  {puedeEditar ? (
                                    <div className="flex items-center justify-end gap-1">
                                      <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="h-8 w-20 text-right text-xs tabular-nums"
                                        value={op.coste_hora}
                                        onChange={(e) =>
                                          handleUpdateOpRow(op.key, {
                                            coste_hora: e.target.value,
                                          })
                                        }
                                      />
                                      <span className="text-xs text-muted-foreground">€/h</span>
                                    </div>
                                  ) : (
                                    <span className="tabular-nums">
                                      {formatCurrency(costeH)}/h
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell className="py-1.5 text-right text-sm font-medium tabular-nums">
                                  {puedeVerCostes ? formatCurrency(opTotal) : "—"}
                                </TableCell>
                                {puedeEditar ? (
                                  <TableCell className="py-1.5 text-right">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      title="Eliminar operación"
                                      onClick={() => handleRemoveOpRow(op.key)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-rose-600" />
                                    </Button>
                                  </TableCell>
                                ) : null}
                              </TableRow>
                            );
                          })
                        )}

                        {puedeVerCostes ? (
                          <TableRow className="border-t-2 bg-muted/30 font-semibold hover:bg-muted/30">
                            <TableCell colSpan={4} className="text-xs text-muted-foreground">
                              Materiales: {formatCurrency(totalMateriales)} · Mano de obra:{" "}
                              {formatCurrency(totalManoObra)}
                            </TableCell>
                            <TableCell className="text-right text-xs uppercase text-muted-foreground">
                              Total
                            </TableCell>
                            <TableCell className="text-right text-sm tabular-nums">
                              {formatCurrency(totalMateriales + totalManoObra)}
                            </TableCell>
                            {puedeEditar ? <TableCell /> : null}
                          </TableRow>
                        ) : null}
                      </TableBody>
                    </Table>
                  </div>

                  {puedeEditar ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleAddCompRow}
                        disabled={isPending}
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />
                        Añadir fila
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleGuardarEscandallo}
                        disabled={isPending}
                      >
                        <Save className="mr-1.5 h-4 w-4" />
                        {isPending ? "Guardando..." : "Guardar escandallo"}
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="donde">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dónde se usa este artículo</CardTitle>
              <CardDescription>
                Escandallos en los que aparece como componente.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {dondeSeUsa.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No se utiliza en ningún escandallo todavía.
                </p>
              ) : (
                <div className="divide-y">
                  {dondeSeUsa.map((d) => (
                    <div key={d.escandallo_id} className="flex items-center justify-between py-2.5 text-sm">
                      <Link
                        href={`/catalogo/${d.articulo_padre_id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {d.referencia_padre} — {d.nombre_padre} (V{d.version})
                      </Link>
                      <span className="tabular-nums text-muted-foreground">
                        {d.cantidad} ud · merma {d.merma_pct}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={confirmDeleteVersion}
        onOpenChange={(o) => !o && setConfirmDeleteVersion(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar versión de escandallo</DialogTitle>
            <DialogDescription>
              ¿Seguro que quieres eliminar definitivamente la{" "}
              <span className="font-medium text-foreground">
                Versión V{escandalloActivo?.version}
              </span>{" "}
              del escandallo junto con sus líneas y operaciones? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteVersion(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleEliminarVersion}
              disabled={isPending}
            >
              {isPending ? "Eliminando..." : "Eliminar versión"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
