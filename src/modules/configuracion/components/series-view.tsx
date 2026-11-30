"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import { DataTable } from "@/components/data-table/data-table";
import { FormSheet } from "@/components/forms/form-sheet";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { guardarSerie } from "@/modules/configuracion/actions/configuracion";

type Serie = Tables<"series_numeracion">;
type TipoDoc = Enums<"tipo_documento_serie">;

const TIPOS_DOC: { value: TipoDoc; label: string }[] = [
  { value: "presupuesto", label: "Presupuesto" },
  { value: "pedido", label: "Pedido" },
  { value: "albaran", label: "Albarán" },
  { value: "factura", label: "Factura" },
  { value: "rectificativa", label: "Rectificativa" },
  { value: "simplificada", label: "Simplificada" },
  { value: "pedido_compra", label: "Pedido de compra" },
  { value: "orden_fabricacion", label: "Orden de fabricación" },
];

interface SeriesViewProps {
  series: Serie[];
  emisores: { id: string; nombre_fiscal: string }[];
}

export function SeriesView({ series, emisores }: SeriesViewProps) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const currentYear = new Date().getFullYear();
  const [emisorId, setEmisorId] = React.useState(emisores[0]?.id ?? "");
  const [tipo, setTipo] = React.useState<TipoDoc>("factura");
  const [codigo, setCodigo] = React.useState("FAC");
  const [nombre, setNombre] = React.useState(`Facturas ${currentYear}`);
  const [prefijo, setPrefijo] = React.useState(`${currentYear}-`);
  const [ejercicio, setEjercicio] = React.useState(currentYear);
  const [siguienteNumero, setSiguienteNumero] = React.useState(1000);
  const [porDefecto, setPorDefecto] = React.useState(true);

  const emisorMap = new Map(emisores.map((e) => [e.id, e.nombre_fiscal]));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarSerie({
        emisor_id: emisorId,
        tipo_documento: tipo,
        codigo,
        nombre,
        prefijo,
        ejercicio,
        siguiente_numero: siguienteNumero,
        digitos: 5,
        por_defecto: porDefecto,
        activa: true,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Serie guardada");
        setOpen(false);
      }
    });
  }

  const columns: ColumnDef<Serie, unknown>[] = [
    {
      accessorKey: "nombre",
      header: "Serie",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.nombre}</p>
          <p className="text-xs text-muted-foreground">
            {emisorMap.get(row.original.emisor_id) ?? "—"}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "tipo_documento",
      header: "Documento",
      cell: ({ row }) =>
        TIPOS_DOC.find((t) => t.value === row.original.tipo_documento)?.label ??
        row.original.tipo_documento,
    },
    {
      accessorKey: "prefijo",
      header: "Prefijo",
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.prefijo}</span>
      ),
    },
    {
      accessorKey: "ejercicio",
      header: "Año",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.ejercicio}</span>
      ),
    },
    {
      accessorKey: "siguiente_numero",
      header: "Siguiente nº",
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.prefijo}
          {String(row.original.siguiente_numero).padStart(row.original.digitos, "0")}
        </span>
      ),
    },
    {
      accessorKey: "activa",
      header: "Estado",
      cell: ({ row }) => (
        <StatusBadge status={row.original.activa ? "activo" : "inactivo"} />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Series de numeración</h1>
          <p className="text-sm text-muted-foreground">
            Numeración correlativa sin huecos por emisor, tipo de documento y ejercicio.
          </p>
        </div>
        <Button onClick={() => setOpen(true)} disabled={emisores.length === 0}>
          <Plus className="mr-1.5 h-4 w-4" />
          Nueva serie
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={series}
        searchPlaceholder="Buscar serie o prefijo..."
        emptyTitle="Sin series configuradas"
        emptyDescription="Crea series de facturación para tus emisores."
      />

      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title="Nueva serie de numeración"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Emisor</Label>
            <Select value={emisorId} onValueChange={(v) => v && setEmisorId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecciona emisor" />
              </SelectTrigger>
              <SelectContent>
                {emisores.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.nombre_fiscal}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Tipo de documento</Label>
              <Select
                value={tipo}
                onValueChange={(v) => v && setTipo(v as TipoDoc)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_DOC.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ser-anio">Ejercicio</Label>
              <Input
                id="ser-anio"
                type="number"
                className="tabular-nums"
                value={ejercicio}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  setEjercicio(y);
                  if (y >= 2000 && y <= 2100) {
                    setPrefijo(`${y}-`);
                  }
                }}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ser-nombre">Nombre</Label>
            <Input
              id="ser-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ser-codigo">Código</Label>
              <Input
                id="ser-codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ser-prefijo">Prefijo</Label>
              <Input
                id="ser-prefijo"
                value={prefijo}
                onChange={(e) => setPrefijo(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ser-sig">Inicio nº</Label>
              <Input
                id="ser-sig"
                type="number"
                min={1}
                className="tabular-nums"
                value={siguienteNumero}
                onChange={(e) => setSiguienteNumero(Number(e.target.value) || 1000)}
                required
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Formato generado:{" "}
            <span className="font-mono font-medium text-foreground">
              {ejercicio}-{String(siguienteNumero).padStart(5, "0")}
            </span>
          </p>

          <div className="flex items-center justify-between rounded-md border p-3">
            <Label htmlFor="ser-defecto">Serie por defecto</Label>
            <Switch
              id="ser-defecto"
              checked={porDefecto}
              onCheckedChange={setPorDefecto}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar"}
            </Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
