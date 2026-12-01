"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calculator, CheckCircle2, Copy, ExternalLink, ImagePlus, Layers, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Enums, Tables } from "@/types/database.types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { ArticuloCombobox } from "@/components/forms/articulo-combobox";
import { formatCurrency } from "@/lib/math/money";
import { calculateMarginPercent } from "@/lib/math/bom";
import {
  activarEscandallo,
  crearEscandallo,
  crearNuevaVersionEscandallo,
  duplicarArticulo,
  eliminarImagenArticulo,
  eliminarVariante,
  eliminarVersionEscandallo,
  guardarArticulo,
  guardarDatosCompraArticulo,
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
  proveedoresArticulo: Tables<"articulos_proveedores">[];
  proveedoresDisponibles: { id: string; nombre: string }[];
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

interface EditableCompraRow {
  key: string;
  id?: string;
  proveedor_id: string;
  referencia_proveedor: string;
  coste: string;
  coste_envio: string;
  enlace: string;
  observaciones: string;
}

const MIN_ESCANDALLO_ROWS = 10;
const MIN_COMPRA_ROWS = 5;

function buildInitialCompraRows(
  filas: Tables<"articulos_proveedores">[],
): EditableCompraRow[] {
  const rows: EditableCompraRow[] = filas.map((f, idx) => ({
    key: `prov-${f.id}-${idx}`,
    id: f.id,
    proveedor_id: f.proveedor_id,
    referencia_proveedor: f.referencia_proveedor ?? "",
    coste: String(f.coste),
    coste_envio: String(f.coste_envio ?? 0),
    enlace: f.enlace ?? "",
    observaciones: f.observaciones ?? "",
  }));
  while (rows.length < MIN_COMPRA_ROWS) {
    rows.push({
      key: `prov-empty-${rows.length}`,
      proveedor_id: "",
      referencia_proveedor: "",
      coste: "0",
      coste_envio: "0",
      enlace: "",
      observaciones: "",
    });
  }
  return rows;
}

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
  proveedoresArticulo,
  proveedoresDisponibles,
  componentesDisponibles,
  puedeVerCostes,
  puedeEditar,
}: ArticuloDetalleViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [confirmDeleteVersion, setConfirmDeleteVersion] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("general");

  // Variante nueva / edición
  const [vSku, setVSku] = React.useState("");
  const [vNombre, setVNombre] = React.useState("");
  const [vPrecio, setVPrecio] = React.useState("");
  const [editingVarId, setEditingVarId] = React.useState<string | null>(null);
  const [editVarSku, setEditVarSku] = React.useState("");
  const [editVarNombre, setEditVarNombre] = React.useState("");
  const [editVarPrecio, setEditVarPrecio] = React.useState("");

  // Datos maestros editables del artículo (estilo SAP B1)
  const [referenciaInput, setReferenciaInput] = React.useState(articulo.referencia);
  const [refProveedorInput, setRefProveedorInput] = React.useState(
    articulo.referencia_proveedor ?? "",
  );
  const [nombreInput, setNombreInput] = React.useState(articulo.nombre);
  const [tipoInput, setTipoInput] = React.useState<Enums<"tipo_articulo">>(
    articulo.tipo,
  );
  const [unidadInput, setUnidadInput] = React.useState(articulo.unidad);
  const [precioVentaInput, setPrecioVentaInput] = React.useState(
    String(articulo.precio_venta),
  );
  const [controlaStockInput, setControlaStockInput] = React.useState(
    articulo.controla_stock,
  );
  const [esVenta, setEsVenta] = React.useState(
    (articulo.uso_comercial ?? "ambos") === "venta" ||
    (articulo.uso_comercial ?? "ambos") === "ambos",
  );
  const [esCompra, setEsCompra] = React.useState(
    (articulo.uso_comercial ?? "ambos") === "compra" ||
    (articulo.uso_comercial ?? "ambos") === "ambos",
  );
  const [trazaInput, setTrazaInput] = React.useState<Enums<"tipo_traza">>(
    articulo.traza,
  );
  const [stockMinInput, setStockMinInput] = React.useState(
    String(articulo.stock_minimo),
  );
  const [descripcionInput, setDescripcionInput] = React.useState(
    articulo.descripcion ?? "",
  );
  const [activoInput, setActivoInput] = React.useState(articulo.activo);
  const [costeInput, setCosteInput] = React.useState(
    String(costeBase?.coste_compra ?? 0),
  );
  // Logística
  const [largoCm, setLargoCm] = React.useState(
    articulo.largo_cm != null ? String(articulo.largo_cm) : "",
  );
  const [anchoCm, setAnchoCm] = React.useState(
    articulo.ancho_cm != null ? String(articulo.ancho_cm) : "",
  );
  const [altoCm, setAltoCm] = React.useState(
    articulo.alto_cm != null ? String(articulo.alto_cm) : "",
  );
  const [pesoKg, setPesoKg] = React.useState(
    articulo.peso_kg != null ? String(articulo.peso_kg) : "",
  );

  const largoNum = Number(largoCm || 0);
  const anchoNum = Number(anchoCm || 0);
  const altoNum = Number(altoCm || 0);
  const volumenM3 =
    largoNum > 0 && anchoNum > 0 && altoNum > 0
      ? (largoNum * anchoNum * altoNum) / 1_000_000
      : 0;

  // Datos de compra (mínimo 5 filas vacías por defecto)
  const compraSyncKey = `${articulo.id}:${proveedoresArticulo.map((p) => `${p.id}-${p.proveedor_id}-${p.coste}-${p.coste_envio}`).join(",")}`;
  const [prevCompraSyncKey, setPrevCompraSyncKey] = React.useState(compraSyncKey);
  const [compraRows, setCompraRows] = React.useState<EditableCompraRow[]>(() =>
    buildInitialCompraRows(proveedoresArticulo),
  );
  if (compraSyncKey !== prevCompraSyncKey) {
    setPrevCompraSyncKey(compraSyncKey);
    setCompraRows(buildInitialCompraRows(proveedoresArticulo));
  }
  const provMap = new Map(proveedoresDisponibles.map((p) => [p.id, p]));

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
  const maxCosteProveedores = compraRows.reduce((max, row) => {
    if (!row.proveedor_id) return max;
    const val = Number(row.coste || 0);
    return !Number.isNaN(val) && val > max ? val : max;
  }, 0);
  const costeActual =
    maxCosteProveedores > 0
      ? maxCosteProveedores
      : (costeBase?.coste_escandallo ?? costeBase?.coste_compra ?? 0);
  const pvpActual = Number(precioVentaInput || 0);
  const margen = calculateMarginPercent(
    Number.isNaN(pvpActual) ? articulo.precio_venta : pvpActual,
    costeActual,
  );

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

  function startEditVariante(v: Tables<"articulos_variantes">) {
    setEditingVarId(v.id);
    setEditVarSku(v.sku);
    setEditVarNombre(v.nombre);
    setEditVarPrecio(v.precio_venta != null ? String(v.precio_venta) : "");
  }

  function handleSaveEditVariante(varianteId: string) {
    startTransition(async () => {
      const res = await guardarVariante({
        id: varianteId,
        articulo_id: articulo.id,
        sku: editVarSku,
        nombre: editVarNombre,
        precio_venta: editVarPrecio.trim() !== "" ? Number(editVarPrecio) : null,
        atributos: {},
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Variante actualizada");
        setEditingVarId(null);
      }
    });
  }

  function handleDeleteVariante(varianteId: string) {
    startTransition(async () => {
      const res = await eliminarVariante({
        id: varianteId,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Variante eliminada");
        if (editingVarId === varianteId) setEditingVarId(null);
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

  function handleSaveMaestro(e?: React.FormEvent) {
    e?.preventDefault();
    const usoComercial: "compra" | "venta" | "ambos" =
      esCompra && esVenta ? "ambos" : esCompra ? "compra" : "venta";
    startTransition(async () => {
      const res = await guardarArticulo({
        id: articulo.id,
        referencia: referenciaInput,
        referencia_proveedor: refProveedorInput || null,
        nombre: nombreInput,
        descripcion: descripcionInput || null,
        tipo: tipoInput,
        uso_comercial: usoComercial,
        categoria_id: articulo.categoria_id,
        unidad: unidadInput || "ud",
        precio_venta: Number(precioVentaInput || 0),
        ...(puedeVerCostes ? { coste_compra: Number(costeInput || 0) } : {}),
        iva_id: articulo.iva_id,
        controla_stock: tipoInput === "servicio" ? false : controlaStockInput,
        traza: trazaInput,
        stock_minimo: Number(stockMinInput || 0),
        largo_cm: largoCm.trim() !== "" ? Number(largoCm) : null,
        ancho_cm: anchoCm.trim() !== "" ? Number(anchoCm) : null,
        alto_cm: altoCm.trim() !== "" ? Number(altoCm) : null,
        peso_kg: pesoKg.trim() !== "" ? Number(pesoKg) : null,
        activo: activoInput,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Datos maestros del artículo guardados");
    });
  }

  function handleAddCompraRow() {
    rowSeqRef.current += 1;
    setCompraRows((prev) => [
      ...prev,
      {
        key: `prov-extra-${rowSeqRef.current}`,
        proveedor_id: "",
        referencia_proveedor: "",
        coste: "0",
        coste_envio: "0",
        enlace: "",
        observaciones: "",
      },
    ]);
  }

  function handleUpdateCompraRow(
    key: string,
    patch: Partial<EditableCompraRow>,
  ) {
    setCompraRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );
  }

  function handleClearOrRemoveCompraRow(key: string) {
    setCompraRows((prev) => {
      if (prev.length > MIN_COMPRA_ROWS) {
        return prev.filter((r) => r.key !== key);
      }
      return prev.map((r) =>
        r.key === key
          ? {
            key: r.key,
            proveedor_id: "",
            referencia_proveedor: "",
            coste: "0",
            coste_envio: "0",
            enlace: "",
            observaciones: "",
          }
          : r,
      );
    });
  }

  function handleGuardarDatosCompra() {
    const filasValidas = compraRows
      .filter((r) => Boolean(r.proveedor_id))
      .map((r) => ({
        id: r.id,
        proveedor_id: r.proveedor_id,
        referencia_proveedor: r.referencia_proveedor || null,
        coste: Number(r.coste || 0),
        coste_envio: Number(r.coste_envio || 0),
        enlace: r.enlace || null,
        observaciones: r.observaciones || null,
      }));

    startTransition(async () => {
      const res = await guardarDatosCompraArticulo({
        articulo_id: articulo.id,
        filas: filasValidas,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Datos de compra guardados");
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
    <div className="space-y-4">
      {/* Barra superior de ventana estilo SAP B1 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <Link
            href="/catalogo"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a productos
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold">Datos maestros artículo</h1>
            <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-medium">
              {articulo.referencia}
            </span>
            <StatusBadge status={activoInput ? "activo" : "inactivo"} />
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

      {/* Cabecera maestra fija (siempre visible sobre las pestañas, estilo SAP B1) */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid gap-5 lg:grid-cols-[1fr_175px_185px]">
            {/* Columna izquierda: filas horizontales Etiqueta + Campo */}
            <div className="space-y-2.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                  <Label
                    htmlFor="sap-ref"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Nº de artículo
                  </Label>
                  <Input
                    id="sap-ref"
                    value={referenciaInput}
                    onChange={(e) => setReferenciaInput(e.target.value)}
                    disabled={!puedeEditar}
                    className="h-8 bg-orange-50 font-mono text-xs dark:bg-orange-950/30"
                  />
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                  <Label
                    htmlFor="sap-ref-prov"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Ref. proveedor
                  </Label>
                  <Input
                    id="sap-ref-prov"
                    value={refProveedorInput}
                    onChange={(e) => setRefProveedorInput(e.target.value)}
                    disabled={!puedeEditar}
                    placeholder="—"
                    className="h-8 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                <Label
                  htmlFor="sap-nombre"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Nombre
                </Label>
                <Input
                  id="sap-nombre"
                  value={nombreInput}
                  onChange={(e) => setNombreInput(e.target.value)}
                  disabled={!puedeEditar}
                  className="h-8 text-sm font-medium"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Clase de artículo
                  </Label>
                  <Select
                    value={tipoInput}
                    onValueChange={(v) =>
                      v && setTipoInput(v as Enums<"tipo_articulo">)
                    }
                    disabled={!puedeEditar}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="compraventa">Compraventa</SelectItem>
                      <SelectItem value="ensamblado">Ensamblado (BOM)</SelectItem>
                      <SelectItem value="componente">Componente</SelectItem>
                      <SelectItem value="servicio">Servicio</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                  <Label
                    htmlFor="sap-ud"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Unidad de medida
                  </Label>
                  <Input
                    id="sap-ud"
                    value={unidadInput}
                    onChange={(e) => setUnidadInput(e.target.value)}
                    disabled={!puedeEditar}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                  <Label
                    htmlFor="sap-pvp"
                    className="whitespace-nowrap text-xs font-medium text-muted-foreground"
                  >
                    Precio / ud
                  </Label>
                  <div className="flex items-center gap-3">
                    <div className="relative w-28 shrink-0">
                      <Input
                        id="sap-pvp"
                        type="number"
                        step="0.0001"
                        min="0"
                        value={precioVentaInput}
                        onChange={(e) => setPrecioVentaInput(e.target.value)}
                        disabled={!puedeEditar}
                        className="h-8 pr-6 text-left text-xs font-medium tabular-nums"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">
                        €
                      </span>
                    </div>
                    {puedeVerCostes ? (
                      <div className="ml-auto flex items-center gap-1.5">
                        <span className="whitespace-nowrap text-xs font-medium text-muted-foreground">
                          Coste / Margen
                        </span>
                        <div className="flex h-8 w-32 shrink-0 items-center justify-between gap-1 rounded-md border bg-muted/30 px-2 text-xs tabular-nums">
                          <span className="font-medium">
                            {formatCurrency(costeActual)}
                          </span>
                          <span className="text-muted-foreground">
                            {margen ? `${margen.toFixed(1)}%` : "—"}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div />
              </div>
            </div>

            {/* Columna derecha: checkboxes de uso estilo SAP B1 */}
            <div className="flex flex-col justify-start gap-3 border-t pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium">
                <Checkbox
                  checked={tipoInput === "servicio" ? false : controlaStockInput}
                  disabled={!puedeEditar || tipoInput === "servicio"}
                  onCheckedChange={(checked) =>
                    setControlaStockInput(Boolean(checked))
                  }
                />
                <span>Art. inventario</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium">
                <Checkbox
                  checked={esVenta}
                  disabled={!puedeEditar}
                  onCheckedChange={(checked) => {
                    const next = Boolean(checked);
                    if (!next && !esCompra) return;
                    setEsVenta(next);
                  }}
                />
                <span>Artículo de venta</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium">
                <Checkbox
                  checked={esCompra}
                  disabled={!puedeEditar}
                  onCheckedChange={(checked) => {
                    const next = Boolean(checked);
                    if (!next && !esVenta) return;
                    setEsCompra(next);
                  }}
                />
                <span>Artículo de compra</span>
              </label>
            </div>

            {/* Columna derecha extrema: Imagen del producto */}
            <div className="flex flex-col items-center justify-between gap-2 border-t pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
              {imagenUrl ? (
                <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-md border bg-muted/20 p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagenUrl}
                    alt={articulo.nombre}
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-28 w-full flex-col items-center justify-center rounded-md border border-dashed text-muted-foreground">
                  <ImagePlus className="mb-1 h-5 w-5" />
                  <span className="text-[11px]">Sin imagen</span>
                </div>
              )}

              {puedeEditar ? (
                <div className="flex w-full items-center gap-1.5">
                  <label className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border bg-background px-2 text-[11px] font-medium hover:bg-accent">
                    <span>{imagenUrl ? "Cambiar" : "Subir imagen"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isPending}
                      onChange={handleUploadImage}
                      className="sr-only"
                    />
                  </label>
                  {imagenUrl ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      title="Eliminar imagen"
                      disabled={isPending}
                      onClick={handleDeleteImage}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pestañas estilo SAP B1 */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="compras">
            Datos de compra ({proveedoresArticulo.length})
          </TabsTrigger>
          <TabsTrigger value="variantes">Variantes ({variantes.length})</TabsTrigger>
          <TabsTrigger value="escandallo">
            Escandallo / BOM ({escandallos.length})
          </TabsTrigger>
          <TabsTrigger value="donde">Dónde se usa ({dondeSeUsa.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardContent className="pt-6">
              <div className="grid gap-8 md:grid-cols-2">
                {/* Columna izquierda de General: Trazabilidad, Stock mínimo, Descripción y Estado */}
                <div className="flex flex-col justify-between space-y-6">
                  <div className="space-y-5">
                    <div className="space-y-3">
                      <p className="border-b pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Trazabilidad e inventario
                      </p>
                      <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                        <Label className="text-xs text-muted-foreground">
                          Gestionar artículo por
                        </Label>
                        <Select
                          value={trazaInput}
                          onValueChange={(v) =>
                            v && setTrazaInput(v as Enums<"tipo_traza">)
                          }
                          disabled={!puedeEditar}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ninguna">Sin trazabilidad</SelectItem>
                            <SelectItem value="lote">Por lote</SelectItem>
                            <SelectItem value="serie">Por nº de serie / MAC</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                        <Label
                          htmlFor="sap-stock-min"
                          className="text-xs text-muted-foreground"
                        >
                          Stock mínimo
                        </Label>
                        <Input
                          id="sap-stock-min"
                          type="number"
                          min="0"
                          step="0.01"
                          value={stockMinInput}
                          onChange={(e) => setStockMinInput(e.target.value)}
                          disabled={!puedeEditar}
                          className="h-8 text-right text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="border-b pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Descripción y notas
                      </p>
                      <Textarea
                        rows={4}
                        value={descripcionInput}
                        onChange={(e) => setDescripcionInput(e.target.value)}
                        disabled={!puedeEditar}
                        placeholder="Descripción técnica o comercial del artículo..."
                        className="text-sm"
                      />
                    </div>
                  </div>

                  {/* Selector de estado Activo / Inactivo estilo SAP B1 */}
                  <div className="space-y-2 border-t pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Estado del artículo
                    </p>
                    <div className="flex items-center gap-6">
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="estado-articulo"
                          checked={activoInput}
                          disabled={!puedeEditar}
                          onChange={() => setActivoInput(true)}
                          className="accent-primary"
                        />
                        <span>Activo</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="estado-articulo"
                          checked={!activoInput}
                          disabled={!puedeEditar}
                          onChange={() => setActivoInput(false)}
                          className="accent-primary"
                        />
                        <span>Inactivo</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Columna derecha de General: Costes e Imagen */}
                <div className="space-y-6">
                  {puedeVerCostes ? (
                    <div className="space-y-3">
                      <p className="border-b pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Datos de costes
                      </p>
                      <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                        <Label
                          htmlFor="coste-upd"
                          className="text-xs text-muted-foreground"
                        >
                          Coste de compra (EUR)
                        </Label>
                        <Input
                          id="coste-upd"
                          type="number"
                          step="0.0001"
                          min="0"
                          className="h-8 text-right text-xs tabular-nums"
                          value={costeInput}
                          onChange={(e) => setCosteInput(e.target.value)}
                          disabled={!puedeEditar}
                        />
                      </div>
                      {costeBase?.coste_escandallo != null ? (
                        <div className="grid grid-cols-[140px_1fr] items-center gap-2 text-xs">
                          <span className="text-muted-foreground">
                            Coste escandallo
                          </span>
                          <span className="text-right font-medium tabular-nums">
                            {formatCurrency(costeBase.coste_escandallo)}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="space-y-3">
                    <p className="border-b pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Logística
                    </p>
                    <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <Label
                        htmlFor="sap-largo"
                        className="text-xs text-muted-foreground"
                      >
                        Largo (cm)
                      </Label>
                      <Input
                        id="sap-largo"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0"
                        value={largoCm}
                        onChange={(e) => setLargoCm(e.target.value)}
                        disabled={!puedeEditar}
                        className="h-8 text-right text-xs tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <Label
                        htmlFor="sap-ancho"
                        className="text-xs text-muted-foreground"
                      >
                        Ancho (cm)
                      </Label>
                      <Input
                        id="sap-ancho"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0"
                        value={anchoCm}
                        onChange={(e) => setAnchoCm(e.target.value)}
                        disabled={!puedeEditar}
                        className="h-8 text-right text-xs tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <Label
                        htmlFor="sap-alto"
                        className="text-xs text-muted-foreground"
                      >
                        Alto (cm)
                      </Label>
                      <Input
                        id="sap-alto"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0"
                        value={altoCm}
                        onChange={(e) => setAltoCm(e.target.value)}
                        disabled={!puedeEditar}
                        className="h-8 text-right text-xs tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        Volumen (m³)
                      </span>
                      <div className="flex h-8 items-center justify-end rounded-md border bg-muted/30 px-2.5 text-xs font-medium tabular-nums">
                        {volumenM3 > 0
                          ? `${volumenM3.toLocaleString("es-ES", {
                            minimumFractionDigits: 4,
                            maximumFractionDigits: 6,
                          })} m³`
                          : "—"}
                      </div>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <Label
                        htmlFor="sap-peso"
                        className="text-xs text-muted-foreground"
                      >
                        Peso (kg)
                      </Label>
                      <Input
                        id="sap-peso"
                        type="number"
                        step="0.001"
                        min="0"
                        placeholder="0"
                        value={pesoKg}
                        onChange={(e) => setPesoKg(e.target.value)}
                        disabled={!puedeEditar}
                        className="h-8 text-right text-xs tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="compras">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Datos de compra por proveedor</CardTitle>
                <CardDescription>
                  Registra proveedores, sus referencias, precios unitarios, costes de envío y enlaces de compra.
                </CardDescription>
              </div>
              {puedeEditar && puedeVerCostes ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddCompraRow}
                    disabled={isPending}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir fila
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleGuardarDatosCompra}
                    disabled={isPending}
                  >
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    {isPending ? "Guardando..." : "Guardar compras"}
                  </Button>
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              {!puedeVerCostes ? (
                <p className="text-sm text-muted-foreground">
                  No tienes permiso para ver costes y datos de compra.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-52">Proveedor</TableHead>
                        <TableHead className="w-40">Referencia</TableHead>
                        <TableHead className="w-28 text-right">Precio ud</TableHead>
                        <TableHead className="w-28 text-right">Coste envío</TableHead>
                        <TableHead className="min-w-44">Enlace</TableHead>
                        <TableHead className="min-w-48">Observaciones</TableHead>
                        {puedeEditar ? <TableHead className="w-10" /> : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {compraRows.map((row) => {
                        const prov = row.proveedor_id
                          ? provMap.get(row.proveedor_id)
                          : undefined;
                        const hasProv = Boolean(row.proveedor_id);

                        return (
                          <TableRow key={row.key}>
                            <TableCell className="py-1.5">
                              {puedeEditar ? (
                                <Select
                                  value={row.proveedor_id || "none"}
                                  onValueChange={(v) =>
                                    handleUpdateCompraRow(row.key, {
                                      proveedor_id: !v || v === "none" ? "" : v,
                                    })
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="Sin seleccionar">
                                      {prov ? prov.nombre : "Sin seleccionar"}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">Sin seleccionar</SelectItem>
                                    {proveedoresDisponibles.map((p) => (
                                      <SelectItem key={p.id} value={p.id}>
                                        {p.nombre}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className="text-sm font-medium">
                                  {prov?.nombre ?? "—"}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="py-1.5">
                              <Input
                                className="h-8 font-mono text-xs"
                                placeholder="Ref. proveedor"
                                disabled={!puedeEditar || !hasProv}
                                value={hasProv ? row.referencia_proveedor : ""}
                                onChange={(e) =>
                                  handleUpdateCompraRow(row.key, {
                                    referencia_proveedor: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5 text-right">
                              <Input
                                type="number"
                                step="0.0001"
                                min="0"
                                disabled={!puedeEditar || !hasProv}
                                className="h-8 text-right text-xs tabular-nums"
                                placeholder="—"
                                value={hasProv ? row.coste : ""}
                                onChange={(e) =>
                                  handleUpdateCompraRow(row.key, {
                                    coste: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5 text-right">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                disabled={!puedeEditar || !hasProv}
                                className="h-8 text-right text-xs tabular-nums"
                                placeholder="—"
                                value={hasProv ? row.coste_envio : ""}
                                onChange={(e) =>
                                  handleUpdateCompraRow(row.key, {
                                    coste_envio: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5">
                              <div className="flex items-center gap-1">
                                <Input
                                  type="url"
                                  className="h-8 text-xs"
                                  placeholder="https://..."
                                  disabled={!puedeEditar || !hasProv}
                                  value={hasProv ? row.enlace : ""}
                                  onChange={(e) =>
                                    handleUpdateCompraRow(row.key, {
                                      enlace: e.target.value,
                                    })
                                  }
                                />
                                {hasProv && row.enlace.trim() ? (
                                  <a
                                    href={row.enlace.trim()}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Abrir enlace"
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent hover:text-foreground"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell className="py-1.5">
                              <Input
                                className="h-8 text-xs"
                                placeholder="Notas, plazo, MOQ..."
                                disabled={!puedeEditar || !hasProv}
                                value={hasProv ? row.observaciones : ""}
                                onChange={(e) =>
                                  handleUpdateCompraRow(row.key, {
                                    observaciones: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            {puedeEditar ? (
                              <TableCell className="py-1.5 text-right">
                                {hasProv || compraRows.length > MIN_COMPRA_ROWS ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    title={
                                      compraRows.length > MIN_COMPRA_ROWS
                                        ? "Eliminar fila"
                                        : "Vaciar fila"
                                    }
                                    onClick={() =>
                                      handleClearOrRemoveCompraRow(row.key)
                                    }
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-rose-600" />
                                  </Button>
                                ) : null}
                              </TableCell>
                            ) : null}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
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
                      {puedeEditar ? <TableHead className="w-24 text-right">Acciones</TableHead> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {variantes.map((v) => {
                      const isEditing = editingVarId === v.id;
                      return (
                        <TableRow key={v.id}>
                          <TableCell className="font-mono text-xs">
                            {isEditing ? (
                              <Input
                                className="h-8 font-mono text-xs"
                                value={editVarSku}
                                onChange={(e) => setEditVarSku(e.target.value)}
                              />
                            ) : (
                              v.sku
                            )}
                          </TableCell>
                          <TableCell className="font-medium">
                            {isEditing ? (
                              <Input
                                className="h-8 text-xs"
                                value={editVarNombre}
                                onChange={(e) => setEditVarNombre(e.target.value)}
                              />
                            ) : (
                              v.nombre
                            )}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {isEditing ? (
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="PVP opcional"
                                className="h-8 w-28 text-xs tabular-nums"
                                value={editVarPrecio}
                                onChange={(e) => setEditVarPrecio(e.target.value)}
                              />
                            ) : (
                              formatCurrency(v.precio_venta ?? articulo.precio_venta)
                            )}
                          </TableCell>
                          {puedeEditar ? (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                {isEditing ? (
                                  <>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      title="Guardar variante"
                                      disabled={isPending}
                                      onClick={() => handleSaveEditVariante(v.id)}
                                    >
                                      <Save className="h-3.5 w-3.5 text-emerald-600" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      title="Cancelar"
                                      disabled={isPending}
                                      onClick={() => setEditingVarId(null)}
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                ) : (
                                  <>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      title="Editar variante"
                                      disabled={isPending}
                                      onClick={() => startEditVariante(v)}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      title="Eliminar variante"
                                      disabled={isPending}
                                      onClick={() => handleDeleteVariante(v.id)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      );
                    })}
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
                                  <ArticuloCombobox
                                    value={row.componente_articulo_id}
                                    options={componentesDisponibles}
                                    onChange={(v) =>
                                      handleUpdateCompRow(row.key, {
                                        componente_articulo_id: v,
                                      })
                                    }
                                  />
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

      {/* Barra inferior estilo SAP B1 (Guardar / Volver) */}
      <div className="flex items-center justify-between rounded-lg border bg-card px-4 py-3">
        <div className="flex items-center gap-2">
          {puedeEditar ? (
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={() => handleSaveMaestro()}
            >
              <Save className="mr-1.5 h-4 w-4" />
              {isPending ? "Guardando..." : "Guardar cambios"}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/catalogo" />}
          >
            Cancelar
          </Button>
        </div>
        <span className="text-xs text-muted-foreground">
          Última actualización:{" "}
          {new Date(articulo.actualizado_en).toLocaleDateString("es-ES")}
        </span>
      </div>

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
