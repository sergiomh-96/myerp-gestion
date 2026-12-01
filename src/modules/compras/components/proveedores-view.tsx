"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Copy, ExternalLink, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { PROVINCIAS_ESPANA } from "@/lib/constants/spain";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  crearProveedor,
  duplicarProveedor,
  eliminarProveedor,
} from "@/modules/compras/actions/compras";

type Proveedor = Tables<"proveedores">;

interface ProveedoresViewProps {
  items: Proveedor[];
  total: number;
  page: number;
  pageSize: number;
  puedeCrear: boolean;
  puedeBorrar: boolean;
}

function normalizeWebUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function ProveedoresView({
  items,
  total,
  page,
  pageSize,
  puedeCrear,
  puedeBorrar,
}: ProveedoresViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const estadoFiltro = searchParams.get("estado") ?? "all";

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Proveedor | null>(null);
  const [deleting, setDeleting] = React.useState<Proveedor | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const [nombre, setNombre] = React.useState("");
  const [nif, setNif] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [provincia, setProvincia] = React.useState("");
  const [pais, setPais] = React.useState("ES");
  const [web, setWeb] = React.useState("");
  const [plazo, setPlazo] = React.useState("7");
  const [activo, setActivo] = React.useState(true);
  const [notas, setNotas] = React.useState("");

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

  function openNew() {
    setEditing(null);
    setNombre("");
    setNif("");
    setEmail("");
    setTelefono("");
    setProvincia("");
    setPais("ES");
    setWeb("");
    setPlazo("7");
    setActivo(true);
    setNotas("");
    setOpen(true);
  }

  function openEdit(p: Proveedor) {
    setEditing(p);
    setNombre(p.nombre);
    setNif(p.nif ?? "");
    setEmail(p.email ?? "");
    setTelefono(p.telefono ?? "");
    setProvincia(p.provincia ?? "");
    setPais(p.pais || "ES");
    setWeb(p.web ?? "");
    setPlazo(p.plazo_entrega_dias != null ? String(p.plazo_entrega_dias) : "");
    setActivo(p.activo);
    setNotas(p.notas ?? "");
    setOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearProveedor({
        id: editing?.id,
        nombre,
        nif: nif || null,
        email: email || null,
        telefono: telefono || null,
        provincia: provincia || null,
        pais: pais || "ES",
        web: web || null,
        plazo_entrega_dias: plazo.trim() !== "" ? Number(plazo) : null,
        activo,
        notas: notas || null,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(editing ? "Proveedor actualizado" : "Proveedor creado");
        setOpen(false);
      }
    });
  }

  function handleDuplicate(p: Proveedor) {
    startTransition(async () => {
      const res = await duplicarProveedor({ id: p.id });
      if (!res.success) toast.error(res.error);
      else toast.success(`Proveedor duplicado: "${res.data.nombre}"`);
    });
  }

  function handleConfirmDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const res = await eliminarProveedor({ id: deleting.id });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(`Proveedor "${deleting.nombre}" eliminado`);
        setDeleting(null);
      }
    });
  }

  const columns: ColumnDef<Proveedor, unknown>[] = [
    {
      accessorKey: "nombre",
      header: "Nombre",
      cell: ({ row }) => (
        <Link
          href={`/compras/proveedores/${row.original.id}`}
          className="font-medium text-foreground hover:text-primary hover:underline"
        >
          {row.original.nombre}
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
      header: "Fecha alta",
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
      accessorKey: "activo",
      header: "Estado",
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.activo ? "activo" : "inactivo"}
          label={row.original.activo ? "Activo" : "Inactivo"}
        />
      ),
    },
    {
      accessorKey: "provincia",
      header: "Provincia",
      cell: ({ row }) => row.original.provincia || "—",
    },
    {
      accessorKey: "pais",
      header: "País",
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.pais || "ES"}</span>
      ),
    },
    {
      accessorKey: "web",
      header: "Enlace Web",
      cell: ({ row }) =>
        row.original.web ? (
          <a
            href={normalizeWebUrl(row.original.web)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <span className="max-w-[140px] truncate">{row.original.web}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        ) : (
          "—"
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
            render={
              <Link
                href={`/compras/proveedores/${row.original.id}`}
                title="Ver ficha"
              />
            }
          >
            <Eye className="h-4 w-4" />
          </Button>
          {puedeCrear ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                title="Editar proveedor"
                onClick={() => openEdit(row.original)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Duplicar proveedor"
                disabled={isPending}
                onClick={() => handleDuplicate(row.original)}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </>
          ) : null}
          {puedeBorrar ? (
            <Button
              variant="ghost"
              size="icon"
              title="Eliminar proveedor"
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
          <h1 className="text-xl font-semibold">Proveedores</h1>
          <p className="text-sm text-muted-foreground">
            Directorio de proveedores para pedidos de compra y datos de aprovisionamiento de artículos.
          </p>
        </div>
        {puedeCrear ? (
          <Button onClick={openNew}>
            <Plus className="mr-1.5 h-4 w-4" />
            Nuevo proveedor
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={items}
        totalCount={total}
        page={page}
        pageSize={pageSize}
        getRowHref={(p) => `/compras/proveedores/${p.id}`}
        searchPlaceholder="Buscar por nombre, NIF, email, teléfono o provincia..."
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
                <SelectItem value="inactivo">Inactivo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
        emptyTitle="Sin proveedores todavía"
        emptyDescription="Añade tu primer proveedor para vincularlo a artículos y pedidos de compra."
        emptyAction={
          puedeCrear ? (
            <Button onClick={openNew}>Crear primer proveedor</Button>
          ) : undefined
        }
        renderMobileCard={(p) => (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <p className="font-medium">{p.nombre}</p>
              <StatusBadge
                status={p.activo ? "activo" : "inactivo"}
                label={p.activo ? "Activo" : "Inactivo"}
              />
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {p.nif || "Sin NIF"} · {p.email || "Sin email"} · {p.telefono || "Sin tel."}
            </p>
          </div>
        )}
      />

      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Editar proveedor" : "Nuevo proveedor"}
        description="Datos de contacto, ubicación y condiciones del proveedor."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="prov-nombre">Nombre / Razón social *</Label>
            <Input
              id="prov-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Electrónica Levante SL"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="prov-nif">NIF / CIF</Label>
              <Input
                id="prov-nif"
                value={nif}
                onChange={(e) => setNif(e.target.value)}
                placeholder="B12345674"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-tel">Teléfono</Label>
              <Input
                id="prov-tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="prov-email">Email</Label>
              <Input
                id="prov-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-web">Enlace Web</Label>
              <Input
                id="prov-web"
                placeholder="https://proveedor.com"
                value={web}
                onChange={(e) => setWeb(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Provincia</Label>
              <Select
                value={provincia || "none"}
                onValueChange={(v) => setProvincia(!v || v === "none" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Provincia (España)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin provincia</SelectItem>
                  {PROVINCIAS_ESPANA.map((prov) => (
                    <SelectItem key={prov} value={prov}>
                      {prov}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-pais">País (ISO 2)</Label>
              <Input
                id="prov-pais"
                maxLength={2}
                value={pais}
                onChange={(e) => setPais(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          <MoreOptionsSection>
            <div className="space-y-2">
              <Label htmlFor="prov-plazo">Plazo de entrega habitual (días)</Label>
              <Input
                id="prov-plazo"
                type="number"
                min={0}
                className="tabular-nums"
                value={plazo}
                onChange={(e) => setPlazo(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <Label htmlFor="prov-activo">Proveedor activo</Label>
              <Switch
                id="prov-activo"
                checked={activo}
                onCheckedChange={setActivo}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prov-notas">Notas internas</Label>
              <Textarea
                id="prov-notas"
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
              {isPending ? "Guardando..." : "Guardar proveedor"}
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
            <DialogTitle>Eliminar proveedor</DialogTitle>
            <DialogDescription>
              ¿Seguro que quieres eliminar a{" "}
              <span className="font-medium text-foreground">{deleting?.nombre}</span>?
              Esta acción no se puede deshacer.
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
