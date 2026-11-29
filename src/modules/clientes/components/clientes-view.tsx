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
import {
  guardarCliente,
  importarClientesCsv,
} from "@/modules/clientes/actions/clientes";

type Cliente = Tables<"clientes">;
type TipoCliente = Enums<"tipo_cliente">;
type EstadoCliente = Enums<"estado_cliente">;

interface ClientesViewProps {
  items: Cliente[];
  total: number;
  page: number;
  pageSize: number;
  puedeCrear: boolean;
}

export function ClientesView({
  items,
  total,
  page,
  pageSize,
  puedeCrear,
}: ClientesViewProps) {
  const [open, setOpen] = React.useState(false);
  const [openCsv, setOpenCsv] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const [nombre, setNombre] = React.useState("");
  const [nombreComercial, setNombreComercial] = React.useState("");
  const [nif, setNif] = React.useState("");
  const [tipo, setTipo] = React.useState<TipoCliente>("empresa");
  const [estado, setEstado] = React.useState<EstadoCliente>("activo");
  const [email, setEmail] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [web, setWeb] = React.useState("");
  const [origen, setOrigen] = React.useState("");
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
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="icon"
            nativeButton={false}
            render={<Link href={`/clientes/${row.original.id}`} title="Ver ficha" />}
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
        description="Cabeceras soportadas: nombre, nif, email, telefono, tipo (empresa|particular). Delimitador ',' o ';'."
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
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
    </div>
  );
}
