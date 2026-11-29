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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPercent } from "@/lib/math/money";
import { guardarImpuesto } from "@/modules/configuracion/actions/configuracion";

type Impuesto = Tables<"impuestos">;
type TipoImpuesto = Enums<"tipo_impuesto">;

const TIPO_LABEL: Record<TipoImpuesto, string> = {
  iva: "IVA",
  recargo: "Recargo equivalencia",
  irpf: "Retención IRPF",
};

export function ImpuestosView({ impuestos }: { impuestos: Impuesto[] }) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const [tipo, setTipo] = React.useState<TipoImpuesto>("iva");
  const [codigo, setCodigo] = React.useState("");
  const [nombre, setNombre] = React.useState("");
  const [porcentaje, setPorcentaje] = React.useState("21");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarImpuesto({
        tipo,
        codigo,
        nombre,
        porcentaje: Number(porcentaje),
        por_defecto: false,
        activo: true,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Impuesto creado");
        setOpen(false);
        setCodigo("");
        setNombre("");
      }
    });
  }

  const columns: ColumnDef<Impuesto, unknown>[] = [
    {
      accessorKey: "nombre",
      header: "Impuesto",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.nombre}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {row.original.codigo}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "tipo",
      header: "Tipo",
      cell: ({ row }) => TIPO_LABEL[row.original.tipo],
    },
    {
      accessorKey: "porcentaje",
      header: "Porcentaje",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatPercent(row.original.porcentaje)}
        </span>
      ),
    },
    {
      accessorKey: "clave_fiscal",
      header: "Clave fiscal",
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.clave_fiscal ?? "—"}</span>
      ),
    },
    {
      accessorKey: "activo",
      header: "Estado",
      cell: ({ row }) => (
        <StatusBadge status={row.original.activo ? "activo" : "inactivo"} />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Impuestos</h1>
          <p className="text-sm text-muted-foreground">
            Tipos de IVA, recargo de equivalencia y retenciones IRPF vigentes.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Nuevo impuesto
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={impuestos}
        searchPlaceholder="Buscar impuesto..."
      />

      <FormSheet open={open} onOpenChange={setOpen} title="Nuevo impuesto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={(v) => v && setTipo(v as TipoImpuesto)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="iva">IVA</SelectItem>
                <SelectItem value="recargo">Recargo equivalencia</SelectItem>
                <SelectItem value="irpf">Retención IRPF</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="imp-codigo">Código</Label>
              <Input
                id="imp-codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="IVA_5"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="imp-pct">Porcentaje (%)</Label>
              <Input
                id="imp-pct"
                type="number"
                step="0.01"
                className="tabular-nums"
                value={porcentaje}
                onChange={(e) => setPorcentaje(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="imp-nombre">Nombre</Label>
            <Input
              id="imp-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="IVA Especial 5%"
              required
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
