"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, Copy, Download, Eye, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import {
  downloadCsvTemplate,
  PLANTILLA_CSV_CLIENTES,
} from "@/lib/csv/download";
import { SECTORES_CLIENTE, type SectorCliente } from "@/lib/constants/spain";
import { DataTable } from "@/components/data-table/data-table";
import { FormSheet, MoreOptionsSection } from "@/components/forms/form-sheet";
import { StatusBadge } from "@/components/layout/status-badge";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  archivarCliente,
  duplicarCliente,
  guardarCliente,
  importarClientesCsv,
} from "@/modules/clientes/actions/clientes";

type Cliente = Tables<"clientes"> & { documentosCount?: number };
type TipoCliente = Enums<"tipo_cliente">;
type EstadoCliente = Enums<"estado_cliente">;

interface ClientesViewProps {
  items: Cliente[];
  total: number;
  page: number;
  pageSize: number;
  puedeCrear: boolean;
  puedeBorrar: boolean;
}

export function ClientesView({
  items,
  total,
  page,
  pageSize,
  puedeCrear,
  puedeBorrar,
}: ClientesViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const estadoFiltro = searchParams.get("estado") ?? "all";

  const [open, setOpen] = React.useState(false);
  const [openCsv, setOpenCsv] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Cliente | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handleEstadoFilterChange(value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value || value === "all") {
      params.delete("estado");
    } else {
      params.set("estado", value);
    }
    params.set("page", "1");
    router.replace(`${pathname}?${params.toString()}`);
  }

  const [nombre, setNombre] = React.useState("");
  const [nombreComercial, setNombreComercial] = React.useState("");
  const [nif, setNif] = React.useState("");
  const [tipo, setTipo] = React.useState<TipoCliente>("empresa");
  const [estado, setEstado] = React.useState<EstadoCliente>("activo");
  const [email, setEmail] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [web, setWeb] = React.useState("");
  const [origen, setOrigen] = React.useState("");
  const [sector, setSector] = React.useState<SectorCliente | "">("");
  const [notas, setNotas] = React.useState("");
  const [csvText, setCsvText] = React.useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarCliente({
        nombre,
        nombre_comercial: nombreComercial || null,
        nif: nif || null,
        tipo,
        estado,
        email: email || null,
        telefono: telefono || null,
        web: web || null,
        origen: origen || null,
        sector: sector || null,
        notas: notas || null,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Cliente creado");
        setOpen(false);
        setNombre("");
        setNif("");
        setEmail("");
        setTelefono("");
      }
    });
  }

  function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await importarClientesCsv({ csvText });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.errores.length > 0) {
        toast.warning(
          `Importados ${res.data.importados} clientes (${res.data.errores.length} filas con error)`,
        );
      } else {
        toast.success(`Importados ${res.data.importados} clientes`);
      }
      setOpenCsv(false);
      setCsvText("");
    });
  }

  function handleConfirmDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const res = await archivarCliente({ id: deleting.id });
      if (!res.success) {
        toast.error(res.error);
      } else {
        toast.success(`Cliente "${deleting.nombre}" eliminado`);
        setDeleting(null);
      }
    });
  }

  function handleDuplicate(cliente: Cliente) {
    startTransition(async () => {
      const res = await duplicarCliente({ id: cliente.id });
      if (!res.success) {
        toast.error(res.error);
      } else {
        toast.success(`Cliente duplicado: "${res.data.nombre}"`);
      }
    });
  }

  const columns: ColumnDef<Cliente, unknown>[] = [
    {
      accessorKey: "nombre",
      header: "Cliente",
      cell: ({ row }) => (
        <Link
          href={`/clientes/${row.original.id}`}
          className="font-medium text-foreground hover:text-primary hover:underline"
        >
          {row.original.nombre}
          {row.original.nombre_comercial ? (
            <span className="block text-xs font-normal text-muted-foreground">
              {row.original.nombre_comercial}
            </span>
          ) : null}
        </Link>
      ),
    },
    {
      accessorKey: "nif",
      header: "NIF / CIF",
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.nif ?? "—"}</span>
      ),
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => row.original.email ?? "—",
    },
    {
      accessorKey: "telefono",
      header: "Teléfono",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.telefono ?? "—"}</span>
      ),
    },
    {
      accessorKey: "creado_en",
      header: "Fecha de alta",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground tabular-nums">
          {row.original.creado_en
            ? new Date(row.original.creado_en).toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })
            : "—"}
        </span>
      ),
    },
    {
      accessorKey: "estado",
      header: "Estado",
      cell: ({ row }) => (
        <StatusBadge
          status={
            row.original.estado === "potencial"
              ? "borrador"
              : row.original.estado === "activo"
                ? "activo"
                : "inactivo"
          }
          label={
            row.original.estado === "potencial"
              ? "Potencial"
              : row.original.estado === "activo"
                ? "Activo"
                : "Inactivo"
          }
        />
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
            render={<Link href={`/clientes/${row.original.id}`} title="Ver ficha" />}
          >
            <Eye className="h-4 w-4" />
          </Button>
          {puedeCrear ? (
            <Button
              variant="ghost"
              size="icon"
              title="Duplicar cliente"
              disabled={isPending}
              onClick={() => handleDuplicate(row.original)}
            >
              <Copy className="h-4 w-4" />
            </Button>
          ) : null}
          {puedeBorrar ? (
            <Button
              variant="ghost"
              size="icon"
              title="Eliminar cliente"
              onClick={() => setDeleting(row.original)}
            >
              <Trash2 className="h-4 w-4 text-rose-600" />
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
          <h1 className="text-xl font-semibold">Clientes</h1>
          <p className="text-sm text-muted-foreground">
            Cartera compartida entre emisores con condiciones fiscales y direcciones.
          </p>
        </div>
        {puedeCrear ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setOpenCsv(true)}>
              <Upload className="mr-1.5 h-4 w-4" />
              Importar CSV
            </Button>
            <Button onClick={() => setOpen(true)} data-testid="new-cliente-button">
              <Plus className="mr-1.5 h-4 w-4" />
              Nuevo cliente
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
        getRowHref={(c) => `/clientes/${c.id}`}
        searchPlaceholder="Buscar por nombre, NIF o email..."
        toolbarExtra={
          <div className="w-40">
            <Select
              value={estadoFiltro}
              onValueChange={handleEstadoFilterChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Todos los estados" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="activo">Activo</SelectItem>
                <SelectItem value="potencial">Potencial</SelectItem>
                <SelectItem value="inactivo">Inactivo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
        emptyTitle="Sin clientes todavía"
        emptyDescription="Crea tu primer cliente o importa un CSV para comenzar."
        emptyAction={
          puedeCrear ? (
            <Button onClick={() => setOpen(true)}>Crear primer cliente</Button>
          ) : undefined
        }
        renderMobileCard={(c) => (
          <Link href={`/clientes/${c.id}`} className="block space-y-1">
            <div className="flex items-center justify-between">
              <p className="font-medium">{c.nombre}</p>
              <StatusBadge
                status={c.estado === "activo" ? "activo" : "inactivo"}
                label={c.estado}
              />
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {c.nif || "Sin NIF"} · {c.email || "Sin email"}
            </p>
          </Link>
        )}
      />

      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title="Nuevo cliente"
        description="Los contactos, direcciones y régimen fiscal completo se gestionan desde su ficha."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cli-nombre">Nombre o razón social *</Label>
            <Input
              id="cli-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Instalaciones Domóticas Norte SL"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cli-nif">NIF / CIF</Label>
              <Input
                id="cli-nif"
                value={nif}
                onChange={(e) => setNif(e.target.value)}
                placeholder="B12345674"
              />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => v && setTipo(v as TipoCliente)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="empresa">Empresa</SelectItem>
                  <SelectItem value="particular">Particular</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cli-email">Email</Label>
              <Input
                id="cli-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cli-tel">Teléfono</Label>
              <Input
                id="cli-tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            </div>
          </div>

          <MoreOptionsSection>
            <div className="space-y-2">
              <Label htmlFor="cli-com">Nombre comercial</Label>
              <Input
                id="cli-com"
                value={nombreComercial}
                onChange={(e) => setNombreComercial(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Sector</Label>
              <Select
                value={sector || "none"}
                onValueChange={(v) =>
                  setSector(!v || v === "none" ? "" : (v as SectorCliente))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un sector" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin especificar</SelectItem>
                  {SECTORES_CLIENTE.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Estado</Label>
                <Select
                  value={estado}
                  onValueChange={(v) => v && setEstado(v as EstadoCliente)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="activo">Activo</SelectItem>
                    <SelectItem value="potencial">Potencial</SelectItem>
                    <SelectItem value="inactivo">Inactivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cli-origen">Origen</Label>
                <Input
                  id="cli-origen"
                  value={origen}
                  onChange={(e) => setOrigen(e.target.value)}
                  placeholder="Web, Meta Ads, Referido..."
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cli-web">Web</Label>
              <Input
                id="cli-web"
                value={web}
                onChange={(e) => setWeb(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cli-notas">Notas internas</Label>
              <Textarea
                id="cli-notas"
                rows={3}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
              />
            </div>
          </MoreOptionsSection>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar cliente"}
            </Button>
          </div>
        </form>
      </FormSheet>

      <FormSheet
        open={openCsv}
        onOpenChange={setOpenCsv}
        title="Importar clientes desde CSV"
        description="Incluye datos fiscales, nombre comercial, sector, origen, descuento y direcciones de facturación y envío. Descarga la plantilla para ver todas las columnas."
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
                downloadCsvTemplate("plantilla-clientes.csv", PLANTILLA_CSV_CLIENTES)
              }
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Descargar plantilla
            </Button>
          </div>
          <div className="space-y-2">
            <Label htmlFor="csv-file">Subir archivo .csv</Label>
            <Input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setCsvText(await file.text());
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="csv-raw">O pegar contenido CSV</Label>
            <Textarea
              id="csv-raw"
              rows={8}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={"nombre;nif;email;telefono;tipo\nAcme Domótica SL;B12345674;hola@acme.es;600111222;empresa"}
              className="font-mono text-xs"
            />
          </div>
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

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {(deleting?.documentosCount ?? 0) > 0
                ? "No se puede eliminar el cliente"
                : "Eliminar cliente definitivamente"}
            </DialogTitle>
            <DialogDescription>
              {(deleting?.documentosCount ?? 0) > 0 ? (
                <>
                  El cliente{" "}
                  <span className="font-medium text-foreground">{deleting?.nombre}</span>{" "}
                  no puede eliminarse todavía.
                </>
              ) : (
                <>
                  ¿Seguro que quieres eliminar definitivamente a{" "}
                  <span className="font-medium text-foreground">{deleting?.nombre}</span>{" "}
                  de la base de datos? Esta acción no se puede deshacer.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {(deleting?.documentosCount ?? 0) > 0 ? (
            <div className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-medium">
                  Tiene {deleting?.documentosCount} documento
                  {deleting?.documentosCount === 1 ? "" : "s"} asociado
                  {deleting?.documentosCount === 1 ? "" : "s"}.
                </p>
                <p className="mt-0.5 text-xs text-rose-800">
                  Debes eliminar primero los documentos asociados a este cliente antes de poder eliminarlo definitivamente.
                </p>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            {(deleting?.documentosCount ?? 0) > 0 ? (
              <Button type="button" onClick={() => setDeleting(null)}>
                Entendido
              </Button>
            ) : (
              <>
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
                  {isPending ? "Eliminando..." : "Eliminar definitivamente"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
