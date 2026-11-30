"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, ChevronDown, Eye, Phone, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import { DataTable } from "@/components/data-table/data-table";
import { FormSheet } from "@/components/forms/form-sheet";
import { StatusBadge, type StatusVariant } from "@/components/layout/status-badge";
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
import {
  crearDocumentoVenta,
  eliminarDocumentoVenta,
} from "@/modules/ventas/actions/ventas";

type ClienteOption = {
  id: string;
  nombre: string;
  nombre_comercial: string | null;
  nif: string | null;
  telefono: string | null;
};

type DocRow = Tables<"documentos_venta"> & {
  cliente: ClienteOption | null;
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
  clientes: ClienteOption[];
  puedeCrear: boolean;
  puedeBorrar: boolean;
}

function formatClienteLabel(c: ClienteOption): string {
  const nombreCompleto =
    c.nombre_comercial &&
    c.nombre_comercial.trim().toLowerCase() !== c.nombre.trim().toLowerCase()
      ? `${c.nombre} (${c.nombre_comercial})`
      : c.nombre;
  return c.telefono ? `${nombreCompleto} · ${c.telefono}` : nombreCompleto;
}

export function VentasView({
  items,
  total,
  page,
  pageSize,
  clientes,
  puedeCrear,
  puedeBorrar,
}: VentasViewProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState<DocRow | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const [tipo, setTipo] = React.useState<TipoDoc>("presupuesto");
  const [clienteId, setClienteId] = React.useState(clientes[0]?.id ?? "");
  const [clienteOpen, setClienteOpen] = React.useState(false);
  const [clienteQuery, setClienteQuery] = React.useState("");
  const clienteBoxRef = React.useRef<HTMLDivElement>(null);
  const [fecha, setFecha] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [regimen, setRegimen] = React.useState<RegimenFiscal>("iva_general");
  const [aplicaIrpf, setAplicaIrpf] = React.useState(false);
  const [irpfPct, setIrpfPct] = React.useState("15");

  React.useEffect(() => {
    if (!clienteOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        clienteBoxRef.current &&
        !clienteBoxRef.current.contains(e.target as Node)
      ) {
        setClienteOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setClienteOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [clienteOpen]);

  const selectedCliente = clientes.find((c) => c.id === clienteId) ?? null;
  const normalizedQuery = clienteQuery.trim().toLowerCase();
  const normalizedPhoneQuery = normalizedQuery.replace(/[\s\-+().]/g, "");
  const filteredClientes = normalizedQuery
    ? clientes.filter((c) => {
        const nameMatch =
          c.nombre.toLowerCase().includes(normalizedQuery) ||
          (c.nombre_comercial?.toLowerCase().includes(normalizedQuery) ?? false);
        const phoneNormalized = (c.telefono ?? "").replace(/[\s\-+().]/g, "");
        const phoneMatch =
          normalizedPhoneQuery.length > 0 &&
          phoneNormalized.includes(normalizedPhoneQuery);
        return nameMatch || phoneMatch;
      })
    : clientes;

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

  function handleConfirmDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const res = await eliminarDocumentoVenta({ documento_id: deleting.id });
      if (!res.success) {
        toast.error(res.error);
      } else {
        toast.success(
          `${TIPO_LABEL[deleting.tipo]} ${deleting.codigo_formateado ?? ""} eliminado`.trim(),
        );
        setDeleting(null);
      }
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
      cell: ({ row }) => {
        const esBorrable =
          puedeBorrar &&
          (row.original.tipo === "presupuesto" ||
            row.original.tipo === "pedido" ||
            row.original.tipo === "albaran");
        return (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              nativeButton={false}
              render={<Link href={`/ventas/${row.original.id}`} title="Abrir" />}
            >
              <Eye className="h-4 w-4" />
            </Button>
            {esBorrable ? (
              <Button
                variant="ghost"
                size="icon"
                title={`Eliminar ${TIPO_LABEL[row.original.tipo].toLowerCase()}`}
                disabled={isPending}
                onClick={() => setDeleting(row.original)}
              >
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            ) : null}
          </div>
        );
      },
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

          <div className="space-y-2" ref={clienteBoxRef}>
            <Label>Cliente</Label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setClienteOpen((v) => !v)}
                className="flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate">
                  {selectedCliente
                    ? formatClienteLabel(selectedCliente)
                    : "Sin cliente asignado"}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>

              {clienteOpen ? (
                <div className="absolute left-0 right-0 z-50 mt-1 rounded-lg border bg-popover text-popover-foreground shadow-md">
                  <div className="flex items-center gap-2 border-b px-2.5 py-2">
                    <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <input
                      type="text"
                      autoFocus
                      value={clienteQuery}
                      onChange={(e) => setClienteQuery(e.target.value)}
                      placeholder="Buscar por nombre o teléfono..."
                      className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto p-1">
                    {!normalizedQuery ? (
                      <button
                        type="button"
                        onClick={() => {
                          setClienteId("");
                          setClienteOpen(false);
                          setClienteQuery("");
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      >
                        <span>Sin cliente asignado</span>
                        {!clienteId ? <Check className="h-3.5 w-3.5" /> : null}
                      </button>
                    ) : null}

                    {filteredClientes.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                        No se encontraron clientes para &ldquo;{clienteQuery}&rdquo;.
                      </p>
                    ) : (
                      filteredClientes.map((c) => {
                        const isSelected = c.id === clienteId;
                        const tieneSegundoNombre =
                          c.nombre_comercial &&
                          c.nombre_comercial.trim().toLowerCase() !==
                            c.nombre.trim().toLowerCase();
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setClienteId(c.id);
                              setClienteOpen(false);
                              setClienteQuery("");
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">
                                {c.nombre}
                                {tieneSegundoNombre ? (
                                  <span className="font-normal text-muted-foreground">
                                    {" "}
                                    · {c.nombre_comercial}
                                  </span>
                                ) : null}
                              </p>
                              <p className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                                <Phone className="h-3 w-3 shrink-0" />
                                <span>{c.telefono || "Sin teléfono"}</span>
                              </p>
                            </div>
                            {isSelected ? (
                              <Check className="h-4 w-4 shrink-0 text-primary" />
                            ) : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : null}
            </div>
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

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Eliminar {deleting ? TIPO_LABEL[deleting.tipo].toLowerCase() : "documento"}
            </DialogTitle>
            <DialogDescription>
              ¿Seguro que quieres eliminar{" "}
              <span className="font-medium text-foreground">
                {deleting ? TIPO_LABEL[deleting.tipo] : ""}{" "}
                {deleting?.codigo_formateado ?? "BORRADOR"}
              </span>
              ? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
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
