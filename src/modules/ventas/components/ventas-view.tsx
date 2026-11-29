"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import { DataTable } from "@/components/data-table/data-table";
import { FormSheet } from "@/components/forms/form-sheet";
import { StatusBadge, type StatusVariant } from "@/components/layout/status-badge";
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
import { formatCurrency } from "@/lib/math/money";
import { crearDocumentoVenta } from "@/modules/ventas/actions/ventas";

type DocRow = Tables<"documentos_venta"> & {
  cliente: { id: string; nombre: string; nif: string | null } | null;
};
type TipoDoc = Enums<"tipo_documento_venta">;
type RegimenFiscal = Enums<"regimen_fiscal_cliente">;

const TIPO_LABEL: Record<TipoDoc, string> = {
  presupuesto: "Presupuesto",
  pedido: "Pedido",
  albaran: "Albarán",
  factura: "Factura",
  rectificativa: "Rectificativa",
  simplificada: "Simplificada",
};

function mapEstadoToVariant(estado: string): StatusVariant {
  if (estado === "emitida") return "emitida";
  if (estado === "anulada") return "rectificada";
  if (estado === "aceptado" || estado === "confirmado" || estado === "entregado")
    return "activo";
  return "borrador";
}

interface VentasViewProps {
  items: DocRow[];
  total: number;
  page: number;
  pageSize: number;
  clientes: { id: string; nombre: string; nif: string | null }[];
  puedeCrear: boolean;
}

export function VentasView({
  items,
  total,
  page,
  pageSize,
  clientes,
  puedeCrear,
}: VentasViewProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const [tipo, setTipo] = React.useState<TipoDoc>("presupuesto");
  const [clienteId, setClienteId] = React.useState(clientes[0]?.id ?? "");
  const [fecha, setFecha] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [regimen, setRegimen] = React.useState<RegimenFiscal>("iva_general");
  const [aplicaIrpf, setAplicaIrpf] = React.useState(false);
  const [irpfPct, setIrpfPct] = React.useState("15");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearDocumentoVenta({
        tipo,
        cliente_id: clienteId || null,
        fecha_emision: fecha,
        regimen_fiscal: regimen,
        aplica_irpf: aplicaIrpf,
        irpf_pct: aplicaIrpf ? Number(irpfPct || 0) : 0,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`${TIPO_LABEL[tipo]} creado en borrador`);
      setOpen(false);
      router.push(`/ventas/${res.data.id}`);
    });
  }

  const columns: ColumnDef<DocRow, unknown>[] = [
    {
      id: "codigo",
      header: "Documento",
      cell: ({ row }) => (
        <Link
          href={`/ventas/${row.original.id}`}
          className="font-medium text-primary hover:underline"
        >
          <span className="font-mono text-xs">
            {row.original.codigo_formateado ?? "BORRADOR"}
          </span>
          <span className="block text-xs text-muted-foreground">
            {TIPO_LABEL[row.original.tipo]}
          </span>
        </Link>
      ),
    },
    {
      id: "cliente",
      header: "Cliente",
      cell: ({ row }) => row.original.cliente?.nombre ?? "Sin cliente",
    },
    {
      accessorKey: "fecha_emision",
      header: "Fecha",
      cell: ({ row }) => (
        <span className="tabular-nums text-sm">{row.original.fecha_emision}</span>
      ),
    },
    {
      accessorKey: "total",
      header: "Total",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(row.original.total)}
        </span>
      ),
    },
    {
      accessorKey: "estado",
      header: "Estado",
      cell: ({ row }) => (
        <StatusBadge
          status={mapEstadoToVariant(row.original.estado)}
          label={row.original.estado}
        />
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
            render={<Link href={`/ventas/${row.original.id}`} title="Abrir" />}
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
          <h1 className="text-xl font-semibold">Ventas y facturación</h1>
          <p className="text-sm text-muted-foreground">
            Presupuestos, pedidos, albaranes y facturas inmutables del emisor activo.
          </p>
        </div>
        {puedeCrear ? (
          <Button onClick={() => setOpen(true)} data-testid="new-doc-button">
            <Plus className="mr-1.5 h-4 w-4" />
            Nuevo documento
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={items}
        totalCount={total}
        page={page}
        pageSize={pageSize}
        getRowHref={(d) => `/ventas/${d.id}`}
        searchPlaceholder="Buscar por número o notas..."
        emptyTitle="Sin documentos en este emisor"
        emptyDescription="Crea tu primer presupuesto o factura para iniciar el flujo comercial."
        emptyAction={
          puedeCrear ? (
            <Button onClick={() => setOpen(true)}>Crear primer documento</Button>
          ) : undefined
        }
        renderMobileCard={(d) => (
          <Link href={`/ventas/${d.id}`} className="block space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-medium text-primary">
                {d.codigo_formateado ?? "BORRADOR"} · {TIPO_LABEL[d.tipo]}
              </span>
              <span className="font-semibold tabular-nums">
                {formatCurrency(d.total)}
              </span>
            </div>
            <p className="text-sm font-medium">{d.cliente?.nombre ?? "Sin cliente"}</p>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-muted-foreground tabular-nums">
                {d.fecha_emision}
              </span>
              <StatusBadge
                status={mapEstadoToVariant(d.estado)}
                label={d.estado}
              />
            </div>
          </Link>
        )}
      />

      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title="Nuevo documento de venta"
        description="Se creará en borrador para añadir líneas y emitir o convertir."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => v && setTipo(v as TipoDoc)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="presupuesto">Presupuesto</SelectItem>
                  <SelectItem value="pedido">Pedido</SelectItem>
                  <SelectItem value="albaran">Albarán</SelectItem>
                  <SelectItem value="factura">Factura</SelectItem>
                  <SelectItem value="rectificativa">Rectificativa</SelectItem>
                  <SelectItem value="simplificada">Factura simplificada</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-fecha">Fecha</Label>
              <Input
                id="doc-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Cliente</Label>
            <Select
              value={clienteId || "none"}
              onValueChange={(v) => setClienteId(!v || v === "none" ? "" : v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Selecciona cliente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin cliente asignado</SelectItem>
                {clientes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre} {c.nif ? `(${c.nif})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Régimen fiscal</Label>
            <Select
              value={regimen}
              onValueChange={(v) => v && setRegimen(v as RegimenFiscal)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="iva_general">IVA general</SelectItem>
                <SelectItem value="recargo_equivalencia">Recargo de equivalencia</SelectItem>
                <SelectItem value="exento">Exento</SelectItem>
                <SelectItem value="intracomunitario">Intracomunitario</SelectItem>
                <SelectItem value="exportacion">Exportación</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-md border p-3">
            <Label htmlFor="doc-irpf">Aplicar retención IRPF</Label>
            <Switch
              id="doc-irpf"
              checked={aplicaIrpf}
              onCheckedChange={setAplicaIrpf}
            />
          </div>

          {aplicaIrpf ? (
            <div className="space-y-2">
              <Label htmlFor="doc-irpf-pct">IRPF (%)</Label>
              <Input
                id="doc-irpf-pct"
                type="number"
                step="0.01"
                className="tabular-nums"
                value={irpfPct}
                onChange={(e) => setIrpfPct(e.target.value)}
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creando..." : "Crear y abrir editor"}
            </Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
