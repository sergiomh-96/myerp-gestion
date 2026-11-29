"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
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
  archivarEmisor,
  guardarEmisor,
} from "@/modules/configuracion/actions/configuracion";

type Emisor = Tables<"emisores">;

interface EmisoresViewProps {
  emisores: Emisor[];
  irpfOptions: { id: string; nombre: string }[];
}

export function EmisoresView({ emisores, irpfOptions }: EmisoresViewProps) {
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Emisor | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const [nif, setNif] = React.useState("");
  const [nombreFiscal, setNombreFiscal] = React.useState("");
  const [nombreComercial, setNombreComercial] = React.useState("");
  const [regimen, setRegimen] = React.useState<"autonomo" | "sociedad">("autonomo");
  const [email, setEmail] = React.useState("");
  const [iban, setIban] = React.useState("");
  const [direccion, setDireccion] = React.useState("");
  const [ciudad, setCiudad] = React.useState("");
  const [codigoPostal, setCodigoPostal] = React.useState("");
  const [pieLegal, setPieLegal] = React.useState("");
  const [irpfId, setIrpfId] = React.useState("");

  function openNew() {
    setEditing(null);
    setNif("");
    setNombreFiscal("");
    setNombreComercial("");
    setRegimen("autonomo");
    setEmail("");
    setIban("");
    setDireccion("");
    setCiudad("");
    setCodigoPostal("");
    setPieLegal("");
    setIrpfId("");
    setOpen(true);
  }

  function openEdit(emisor: Emisor) {
    setEditing(emisor);
    setNif(emisor.nif);
    setNombreFiscal(emisor.nombre_fiscal);
    setNombreComercial(emisor.nombre_comercial ?? "");
    setRegimen(emisor.regimen);
    setEmail(emisor.email ?? "");
    setIban(emisor.iban ?? "");
    setDireccion(emisor.direccion ?? "");
    setCiudad(emisor.ciudad ?? "");
    setCodigoPostal(emisor.codigo_postal ?? "");
    setPieLegal(emisor.pie_legal ?? "");
    setIrpfId(emisor.irpf_defecto_id ?? "");
    setOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarEmisor({
        id: editing?.id,
        nif,
        nombre_fiscal: nombreFiscal,
        nombre_comercial: nombreComercial || null,
        regimen,
        email: email || null,
        iban: iban || null,
        direccion: direccion || null,
        ciudad: ciudad || null,
        codigo_postal: codigoPostal || null,
        pais: "ES",
        pie_legal: pieLegal || null,
        irpf_defecto_id: irpfId || null,
        activo: true,
      });

      if (!res.success) {
        toast.error(res.error);
      } else {
        toast.success(editing ? "Emisor actualizado" : "Emisor creado");
        setOpen(false);
      }
    });
  }

  function handleArchive(id: string) {
    startTransition(async () => {
      const res = await archivarEmisor({ id });
      if (!res.success) toast.error(res.error);
      else toast.success("Emisor archivado");
    });
  }

  const columns: ColumnDef<Emisor, unknown>[] = [
    {
      accessorKey: "nombre_fiscal",
      header: "Nombre fiscal",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.nombre_fiscal}</p>
          {row.original.nombre_comercial ? (
            <p className="text-xs text-muted-foreground">
              {row.original.nombre_comercial}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: "nif",
      header: "NIF / CIF",
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.nif}</span>,
    },
    {
      accessorKey: "regimen",
      header: "Régimen",
      cell: ({ row }) => (
        <span className="capitalize">
          {row.original.regimen === "autonomo" ? "Autónomo" : "Sociedad"}
        </span>
      ),
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => row.original.email ?? "—",
    },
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
        <div className="flex justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => openEdit(row.original)}
            title="Editar"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleArchive(row.original.id)}
            title="Archivar"
          >
            <Trash2 className="h-4 w-4 text-rose-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Emisores</h1>
          <p className="text-sm text-muted-foreground">
            Entidades fiscales (autónomos o sociedades) que emiten documentos y facturan.
          </p>
        </div>
        <Button onClick={openNew} data-testid="new-emisor-button">
          <Plus className="mr-1.5 h-4 w-4" />
          Nuevo emisor
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={emisores}
        searchPlaceholder="Buscar por nombre o NIF..."
        emptyTitle="Sin emisores"
        emptyDescription="Crea tu primer emisor (autónomo o sociedad) para empezar a configurar series y emitir facturas."
        emptyAction={<Button onClick={openNew}>Crear primer emisor</Button>}
        renderMobileCard={(e) => (
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-medium">{e.nombre_fiscal}</p>
              <p className="font-mono text-xs text-muted-foreground">{e.nif}</p>
              <div className="mt-2">
                <StatusBadge status={e.activo ? "activo" : "inactivo"} />
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => openEdit(e)}>
              <Pencil className="h-4 w-4" />
            </Button>
          </div>
        )}
      />

      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Editar emisor" : "Nuevo emisor"}
        description="Datos fiscales y bancarios que aparecerán en presupuestos y facturas."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="em-nombre-fiscal">Nombre fiscal *</Label>
            <Input
              id="em-nombre-fiscal"
              value={nombreFiscal}
              onChange={(e) => setNombreFiscal(e.target.value)}
              placeholder="Sergio García López"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="em-nif">NIF / CIF *</Label>
              <Input
                id="em-nif"
                value={nif}
                onChange={(e) => setNif(e.target.value)}
                placeholder="12345678Z"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Régimen fiscal</Label>
              <Select
                value={regimen}
                onValueChange={(v) =>
                  setRegimen(v === "sociedad" ? "sociedad" : "autonomo")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="autonomo">Autónomo</SelectItem>
                  <SelectItem value="sociedad">Sociedad</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="em-comercial">Nombre comercial</Label>
            <Input
              id="em-comercial"
              value={nombreComercial}
              onChange={(e) => setNombreComercial(e.target.value)}
              placeholder="Domótica Sergio"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="em-email">Email de facturación</Label>
            <Input
              id="em-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="facturacion@empresa.es"
            />
          </div>

          <MoreOptionsSection>
            <div className="space-y-2">
              <Label htmlFor="em-iban">IBAN</Label>
              <Input
                id="em-iban"
                value={iban}
                onChange={(e) => setIban(e.target.value)}
                placeholder="ES91 2100 0418 4502 0005 1332"
              />
            </div>

            <div className="space-y-2">
              <Label>IRPF por defecto</Label>
              <Select
                value={irpfId || "none"}
                onValueChange={(v) => setIrpfId(!v || v === "none" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sin retención por defecto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin retención</SelectItem>
                  {irpfOptions.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="em-dir">Dirección</Label>
              <Input
                id="em-dir"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="em-cp">Código postal</Label>
                <Input
                  id="em-cp"
                  value={codigoPostal}
                  onChange={(e) => setCodigoPostal(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="em-ciudad">Ciudad</Label>
                <Input
                  id="em-ciudad"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="em-pie">Pie legal de factura</Label>
              <Textarea
                id="em-pie"
                rows={3}
                value={pieLegal}
                onChange={(e) => setPieLegal(e.target.value)}
              />
            </div>
          </MoreOptionsSection>

          <div className="flex justify-end gap-2 pt-2">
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
