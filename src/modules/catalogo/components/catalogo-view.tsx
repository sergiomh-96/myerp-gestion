"use client";

import * as React from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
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
  guardarArticulo,
  importarArticulosCsv,
} from "@/modules/catalogo/actions/catalogo";

type ArticuloConCoste = Tables<"articulos"> & {
  coste: Tables<"articulos_costes"> | null;
};
type TipoArticulo = Enums<"tipo_articulo">;
type TipoTraza = Enums<"tipo_traza">;

const TIPO_LABELS: Record<TipoArticulo, string> = {
  compraventa: "Compraventa",
  ensamblado: "Ensamblado",
  componente: "Componente",
  servicio: "Servicio",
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
  const [open, setOpen] = React.useState(false);
  const [openCsv, setOpenCsv] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const [referencia, setReferencia] = React.useState("");
  const [nombre, setNombre] = React.useState("");
  const [tipo, setTipo] = React.useState<TipoArticulo>("compraventa");
  const [unidad, setUnidad] = React.useState("ud");
  const [precioVenta, setPrecioVenta] = React.useState("0");
  const [costeCompra, setCosteCompra] = React.useState("0");
  const [traza, setTraza] = React.useState<TipoTraza>("ninguna");
  const [ivaId, setIvaId] = React.useState(ivas[0]?.id ?? "");
  const [descripcion, setDescripcion] = React.useState("");
  const [csvText, setCsvText] = React.useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarArticulo({
        referencia,
        nombre,
        tipo,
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
        toast.success("Artículo creado");
        setOpen(false);
        setReferencia("");
        setNombre("");
        setPrecioVenta("0");
        setCosteCompra("0");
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

  const columns: ColumnDef<ArticuloConCoste, unknown>[] = [
    {
      accessorKey: "referencia",
      header: "Referencia",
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
      accessorKey: "nombre",
      header: "Artículo",
      cell: ({ row }) => (
        <Link
          href={`/catalogo/${row.original.id}`}
          className="font-medium hover:underline"
        >
          {row.original.nombre}
        </Link>
      ),
    },
    {
      accessorKey: "tipo",
      header: "Tipo",
      cell: ({ row }) => TIPO_LABELS[row.original.tipo],
    },
    {
      accessorKey: "precio_venta",
      header: "PVP",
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
                row.original.coste?.coste_escandallo ??
                row.original.coste?.coste_compra ??
                0;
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
      header: "Estado",
      cell: ({ row }) => (
        <StatusBadge status={row.original.activo ? "activo" : "inactivo"} />
      ),
    },
    {
      id: "acciones",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="icon"
            nativeButton={false}
            render={<Link href={`/catalogo/${row.original.id}`} title="Ver ficha" />}
          >
            <Eye className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Catálogo y productos</h1>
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
        searchPlaceholder="Buscar por referencia o nombre..."
        emptyTitle="Catálogo vacío"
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
        description="Cabeceras: referencia, nombre, tipo (compraventa|ensamblado|componente|servicio), unidad, precio_venta."
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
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
    </div>
  );
}
