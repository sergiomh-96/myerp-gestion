"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Copy, Download, Eye, ImagePlus, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import {
  downloadCsvTemplate,
  PLANTILLA_CSV_ARTICULOS,
} from "@/lib/csv/download";
import { DataTable } from "@/components/data-table/data-table";
import { FormSheet, MoreOptionsSection } from "@/components/forms/form-sheet";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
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
import { formatCurrency } from "@/lib/math/money";
import { calculateMarginPercent } from "@/lib/math/bom";
import {
  duplicarArticulo,
  guardarArticulo,
  importarArticulosCsv,
  subirImagenArticulo,
} from "@/modules/catalogo/actions/catalogo";

type ArticuloConCoste = Tables<"articulos"> & {
  coste: Tables<"articulos_costes"> | null;
  imagenUrl?: string | null;
};
type TipoArticulo = Enums<"tipo_articulo">;
type TipoTraza = Enums<"tipo_traza">;

const TIPO_LABELS: Record<TipoArticulo, string> = {
  compraventa: "Compraventa",
  ensamblado: "Ensamblado",
  componente: "Componente",
  servicio: "Servicio",
};

type UsoComercial = "compra" | "venta" | "ambos";

const USO_COMERCIAL_LABELS: Record<UsoComercial, string> = {
  compra: "Artículo de compra",
  venta: "Artículo de venta",
  ambos: "Ambos",
};

const TRAZA_LABELS: Record<TipoTraza, string> = {
  ninguna: "Sin trazabilidad",
  lote: "Por lote",
  serie: "Por nº de serie / MAC",
};

interface CatalogoViewProps {
  items: ArticuloConCoste[];
  total: number;
  page: number;
  pageSize: number;
  ivas: { id: string; nombre: string }[];
  puedeVerCostes: boolean;
  puedeCrear: boolean;
}

export function CatalogoView({
  items,
  total,
  page,
  pageSize,
  ivas,
  puedeVerCostes,
  puedeCrear,
}: CatalogoViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tipoFiltro = searchParams.get("tipo") ?? "all";
  const usoFiltro = searchParams.get("uso") ?? "all";
  const estadoFiltro = searchParams.get("estado") ?? "all";
  const sortCol = searchParams.get("sort") ?? "referencia";
  const sortDir = searchParams.get("dir") === "desc" ? "desc" : "asc";

  const [open, setOpen] = React.useState(false);

  function updateFilterParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value || value === "all") {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.set("page", "1");
    router.replace(`${pathname}?${params.toString()}`);
  }

  function handleSort(col: "referencia" | "tipo" | "precio_venta" | "activo") {
    const params = new URLSearchParams(searchParams.toString());
    if (sortCol === col) {
      params.set("dir", sortDir === "asc" ? "desc" : "asc");
    } else {
      params.set("sort", col);
      params.set("dir", "asc");
    }
    params.set("page", "1");
    router.replace(`${pathname}?${params.toString()}`);
  }

  function renderSortHeader(
    label: string,
    col: "referencia" | "tipo" | "precio_venta" | "activo",
  ) {
    const isActive = sortCol === col;
    return (
      <button
        type="button"
        onClick={() => handleSort(col)}
        className="inline-flex items-center gap-1 font-medium hover:text-foreground"
      >
        <span>{label}</span>
        {isActive ? (
          sortDir === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" />
          )
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
        )}
      </button>
    );
  }
  const [openCsv, setOpenCsv] = React.useState(false);
  const [hoveredImg, setHoveredImg] = React.useState<{
    src: string;
    alt: string;
    top: number;
    left: number;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const [referencia, setReferencia] = React.useState("");
  const [referenciaProveedor, setReferenciaProveedor] = React.useState("");
  const [nombre, setNombre] = React.useState("");
  const [tipo, setTipo] = React.useState<TipoArticulo>("compraventa");
  const [usoComercial, setUsoComercial] = React.useState<UsoComercial>("ambos");
  const [unidad, setUnidad] = React.useState("ud");
  const [precioVenta, setPrecioVenta] = React.useState("0");
  const [costeCompra, setCosteCompra] = React.useState("0");
  const [traza, setTraza] = React.useState<TipoTraza>("ninguna");
  const [ivaId, setIvaId] = React.useState(ivas[0]?.id ?? "");
  const [descripcion, setDescripcion] = React.useState("");
  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const [csvText, setCsvText] = React.useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (imageFile && imageFile.size > 1024 * 1024) {
      toast.error("La imagen supera el máximo permitido de 1 MB");
      return;
    }
    startTransition(async () => {
      const res = await guardarArticulo({
        referencia,
        referencia_proveedor: referenciaProveedor || null,
        nombre,
        tipo,
        uso_comercial: usoComercial,
        unidad,
        precio_venta: Number(precioVenta || 0),
        ...(puedeVerCostes ? { coste_compra: Number(costeCompra || 0) } : {}),
        traza,
        iva_id: ivaId || null,
        descripcion: descripcion || null,
        controla_stock: tipo !== "servicio",
        stock_minimo: 0,
        activo: true,
      });
      if (!res.success) toast.error(res.error);
      else {
        if (imageFile) {
          const fd = new FormData();
          fd.append("articulo_id", res.data.id);
          fd.append("file", imageFile);
          const up = await subirImagenArticulo(fd);
          if (!up.success) toast.warning(`Artículo creado, pero error en imagen: ${up.error}`);
        }
        toast.success("Artículo creado");
        setOpen(false);
        setReferencia("");
        setReferenciaProveedor("");
        setNombre("");
        setPrecioVenta("0");
        setCosteCompra("0");
        setImageFile(null);
      }
    });
  }

  function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await importarArticulosCsv({ csvText });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(`Importados ${res.data.importados} artículos`);
        setOpenCsv(false);
        setCsvText("");
      }
    });
  }

  function handleDuplicate(articulo: ArticuloConCoste) {
    startTransition(async () => {
      const res = await duplicarArticulo({ id: articulo.id });
      if (!res.success) toast.error(res.error);
      else toast.success(`Artículo duplicado: ${res.data.referencia}`);
    });
  }

  const columns: ColumnDef<ArticuloConCoste, unknown>[] = [
    {
      accessorKey: "referencia",
      header: () => renderSortHeader("Referencia", "referencia"),
      cell: ({ row }) => (
        <Link
          href={`/catalogo/${row.original.id}`}
          className="font-mono text-xs font-medium text-primary hover:underline"
        >
          {row.original.referencia}
        </Link>
      ),
    },
    {
      accessorKey: "referencia_proveedor",
      header: "Ref. proveedor",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.original.referencia_proveedor || "—"}
        </span>
      ),
    },
    {
      accessorKey: "nombre",
      header: "Artículo",
      cell: ({ row }) => (
        <Link
          href={`/catalogo/${row.original.id}`}
          className="flex items-center gap-2.5 font-medium hover:underline"
        >
          {row.original.imagenUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={row.original.imagenUrl}
              alt={row.original.nombre}
              className="h-8 w-8 shrink-0 rounded border object-cover transition-transform duration-150 hover:scale-110"
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const previewSize = 208;
                const top = Math.min(
                  Math.max(12, rect.top - previewSize / 2 + rect.height / 2),
                  window.innerHeight - previewSize - 12,
                );
                const left = rect.right + 12;
                setHoveredImg({
                  src: row.original.imagenUrl as string,
                  alt: row.original.nombre,
                  top,
                  left,
                });
              }}
              onMouseLeave={() => setHoveredImg(null)}
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border bg-muted/40 text-muted-foreground">
              <ImagePlus className="h-3.5 w-3.5" />
            </div>
          )}
          <span className="truncate">{row.original.nombre}</span>
        </Link>
      ),
    },
    {
      accessorKey: "tipo",
      header: () => renderSortHeader("Tipo", "tipo"),
      cell: ({ row }) => TIPO_LABELS[row.original.tipo],
    },
    {
      accessorKey: "uso_comercial",
      header: "Uso",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {USO_COMERCIAL_LABELS[row.original.uso_comercial ?? "ambos"]}
        </span>
      ),
    },
    {
      accessorKey: "precio_venta",
      header: () => renderSortHeader("PVP", "precio_venta"),
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatCurrency(row.original.precio_venta)}
        </span>
      ),
    },
    ...(puedeVerCostes
      ? [
        {
          id: "coste",
          header: "Coste / Margen",
          cell: ({ row }: { row: { original: ArticuloConCoste } }) => {
            const c =
              row.original.coste?.coste_compra && row.original.coste.coste_compra > 0
                ? row.original.coste.coste_compra
                : (row.original.coste?.coste_escandallo ?? 0);
            const margin = calculateMarginPercent(row.original.precio_venta, c);
            return (
              <div className="tabular-nums">
                <span className="text-sm">{formatCurrency(c)}</span>
                {margin ? (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    ({margin.toFixed(1)}%)
                  </span>
                ) : null}
              </div>
            );
          },
        } satisfies ColumnDef<ArticuloConCoste, unknown>,
      ]
      : []),
    {
      accessorKey: "activo",
      header: () => renderSortHeader("Estado", "activo"),
      cell: ({ row }) => (
        <StatusBadge status={row.original.activo ? "activo" : "inactivo"} />
      ),
    },
    {
      id: "acciones",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            nativeButton={false}
            render={<Link href={`/catalogo/${row.original.id}`} title="Ver ficha" />}
          >
            <Eye className="h-4 w-4" />
          </Button>
          {puedeCrear ? (
            <Button
              variant="ghost"
              size="icon"
              title="Duplicar artículo"
              disabled={isPending}
              onClick={() => handleDuplicate(row.original)}
            >
              <Copy className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Productos</h1>
          <p className="text-sm text-muted-foreground">
            Artículos de compraventa, componentes, servicios y dispositivos ensamblados con escandallo.
          </p>
        </div>
        {puedeCrear ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setOpenCsv(true)}>
              <Upload className="mr-1.5 h-4 w-4" />
              Importar CSV
            </Button>
            <Button onClick={() => setOpen(true)} data-testid="new-articulo-button">
              <Plus className="mr-1.5 h-4 w-4" />
              Nuevo artículo
            </Button>
          </div>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={items}
        totalCount={total}
        page={page}
        pageSize={pageSize}
        getRowHref={(a) => `/catalogo/${a.id}`}
        searchPlaceholder="Buscar por referencia, ref. proveedor o nombre..."
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Select
                value={tipoFiltro}
                onValueChange={(v) => updateFilterParam("tipo", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los tipos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los tipos</SelectItem>
                  <SelectItem value="compraventa">Compraventa</SelectItem>
                  <SelectItem value="ensamblado">Ensamblado</SelectItem>
                  <SelectItem value="componente">Componente</SelectItem>
                  <SelectItem value="servicio">Servicio</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-40">
              <Select
                value={usoFiltro}
                onValueChange={(v) => updateFilterParam("uso", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los usos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los usos</SelectItem>
                  <SelectItem value="ambos">Ambos</SelectItem>
                  <SelectItem value="compra">Artículo de compra</SelectItem>
                  <SelectItem value="venta">Artículo de venta</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-36">
              <Select
                value={estadoFiltro}
                onValueChange={(v) => updateFilterParam("estado", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los estados" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los estados</SelectItem>
                  <SelectItem value="activo">Activo</SelectItem>
                  <SelectItem value="inactivo">Inactivo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        }
        emptyTitle="Sin productos todavía"
        emptyDescription="Añade tus dispositivos, componentes o servicios para empezar."
        emptyAction={
          puedeCrear ? (
            <Button onClick={() => setOpen(true)}>Crear primer artículo</Button>
          ) : undefined
        }
        renderMobileCard={(a) => (
          <Link href={`/catalogo/${a.id}`} className="block space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-primary">{a.referencia}</span>
              <span className="font-semibold tabular-nums">
                {formatCurrency(a.precio_venta)}
              </span>
            </div>
            <p className="font-medium">{a.nombre}</p>
            <p className="text-xs text-muted-foreground">{TIPO_LABELS[a.tipo]}</p>
          </Link>
        )}
      />

      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title="Nuevo artículo"
        description="Las variantes y el escandallo multinivel se configuran desde la ficha del artículo."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="art-ref">Referencia (SKU) *</Label>
              <Input
                id="art-ref"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="DOM-TERM-01"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="art-ref-prov">Referencia proveedor</Label>
              <Input
                id="art-ref-prov"
                value={referenciaProveedor}
                onChange={(e) => setReferenciaProveedor(e.target.value)}
                placeholder="PROV-TH-2026"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => v && setTipo(v as TipoArticulo)}>
                <SelectTrigger className="w-full">
                  <SelectValue>{TIPO_LABELS[tipo]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="compraventa">Compraventa</SelectItem>
                  <SelectItem value="ensamblado">Ensamblado (con escandallo)</SelectItem>
                  <SelectItem value="componente">Materia prima / Componente</SelectItem>
                  <SelectItem value="servicio">Servicio</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Uso comercial</Label>
              <Select
                value={usoComercial}
                onValueChange={(v) => v && setUsoComercial(v as UsoComercial)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{USO_COMERCIAL_LABELS[usoComercial]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ambos">Ambos</SelectItem>
                  <SelectItem value="compra">Artículo de compra</SelectItem>
                  <SelectItem value="venta">Artículo de venta</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="art-nombre">Nombre *</Label>
            <Input
              id="art-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Termostato Domótico WiFi"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="art-pvp">Precio venta (sin IVA)</Label>
              <Input
                id="art-pvp"
                type="number"
                step="0.0001"
                className="tabular-nums"
                value={precioVenta}
                onChange={(e) => setPrecioVenta(e.target.value)}
              />
            </div>
            {puedeVerCostes ? (
              <div className="space-y-2">
                <Label htmlFor="art-coste">Coste de compra</Label>
                <Input
                  id="art-coste"
                  type="number"
                  step="0.0001"
                  className="tabular-nums"
                  value={costeCompra}
                  onChange={(e) => setCosteCompra(e.target.value)}
                />
              </div>
            ) : null}
          </div>

          <MoreOptionsSection>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="art-ud">Unidad</Label>
                <Input
                  id="art-ud"
                  value={unidad}
                  onChange={(e) => setUnidad(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Trazabilidad</Label>
                <Select value={traza} onValueChange={(v) => v && setTraza(v as TipoTraza)}>
                  <SelectTrigger className="w-full">
                    <SelectValue>{TRAZA_LABELS[traza]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ninguna">Sin trazabilidad</SelectItem>
                    <SelectItem value="lote">Por lote</SelectItem>
                    <SelectItem value="serie">Por nº de serie / MAC</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>IVA</Label>
              <Select
                value={ivaId || "none"}
                onValueChange={(v) => setIvaId(!v || v === "none" ? "" : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="IVA por defecto">
                    {ivaId
                      ? (ivas.find((i) => i.id === ivaId)?.nombre ?? "IVA seleccionado")
                      : "Por defecto"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Por defecto</SelectItem>
                  {ivas.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="art-img">Imagen del producto (máx. 1 MB)</Label>
              <Input
                id="art-img"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  if (f && f.size > 1024 * 1024) {
                    toast.error("La imagen supera el máximo de 1 MB");
                    e.target.value = "";
                    setImageFile(null);
                    return;
                  }
                  setImageFile(f);
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="art-desc">Descripción</Label>
              <Textarea
                id="art-desc"
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </div>
          </MoreOptionsSection>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar artículo"}
            </Button>
          </div>
        </form>
      </FormSheet>

      <FormSheet
        open={openCsv}
        onOpenChange={setOpenCsv}
        title="Importar artículos desde CSV"
        description="Cabeceras: referencia, nombre, tipo, unidad, precio_venta, coste_compra, traza (ninguna|lote|serie), iva_pct y descripcion."
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
          <div className="flex items-center justify-between rounded-md border bg-muted/30 p-3">
            <div className="text-xs text-muted-foreground">
              ¿Necesitas el formato exacto?
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                downloadCsvTemplate("plantilla-articulos.csv", PLANTILLA_CSV_ARTICULOS)
              }
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Descargar plantilla
            </Button>
          </div>
          <Input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setCsvText(await f.text());
            }}
          />
          <Textarea
            rows={8}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={"referencia;nombre;tipo;unidad;precio_venta\nPCB-01;PCB Principal;ensamblado;ud;0"}
            className="font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenCsv(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || !csvText.trim()}>
              {isPending ? "Importando..." : "Importar"}
            </Button>
          </div>
        </form>
      </FormSheet>

      {hoveredImg ? (
        <div
          className="pointer-events-none fixed z-50 overflow-hidden rounded-lg border bg-popover p-1.5 shadow-xl animate-in fade-in-0 zoom-in-95 duration-150"
          style={{ top: hoveredImg.top, left: hoveredImg.left }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hoveredImg.src}
            alt={hoveredImg.alt}
            className="h-48 w-48 rounded object-contain bg-background"
          />
        </div>
      ) : null}
    </div>
  );
}
