"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { DataTable } from "@/components/data-table/data-table";
import { FormSheet } from "@/components/forms/form-sheet";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  actualizarMiembro,
  invitarUsuario,
} from "@/modules/configuracion/actions/configuracion";

export interface MiembroDetalle extends Tables<"miembros"> {
  perfil: Tables<"perfiles"> | null;
  rol: Tables<"roles"> | null;
  emisor_ids: string[];
}

interface UsuariosViewProps {
  miembros: MiembroDetalle[];
  roles: Tables<"roles">[];
  emisores: { id: string; nombre_fiscal: string; nif: string }[];
}

export function UsuariosView({ miembros, roles, emisores }: UsuariosViewProps) {
  const [openInvite, setOpenInvite] = React.useState(false);
  const [editing, setEditing] = React.useState<MiembroDetalle | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const [email, setEmail] = React.useState("");
  const [nombre, setNombre] = React.useState("");
  const [rolId, setRolId] = React.useState(roles[0]?.id ?? "");
  const [todosEmisores, setTodosEmisores] = React.useState(false);
  const [selectedEmisores, setSelectedEmisores] = React.useState<string[]>([]);
  const [estado, setEstado] = React.useState<"invitado" | "activo" | "desactivado">("activo");

  const emisorMap = new Map(emisores.map((e) => [e.id, e.nombre_fiscal]));

  function toggleEmisor(id: string) {
    setSelectedEmisores((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function openInviteSheet() {
    setEditing(null);
    setEmail("");
    setNombre("");
    setRolId(roles.find((r) => r.codigo === "comercial")?.id ?? roles[0]?.id ?? "");
    setTodosEmisores(false);
    setSelectedEmisores(emisores[0] ? [emisores[0].id] : []);
    setOpenInvite(true);
  }

  function openEditSheet(m: MiembroDetalle) {
    setEditing(m);
    setRolId(m.rol_id);
    setTodosEmisores(m.acceso_todos_emisores);
    setSelectedEmisores(m.emisor_ids);
    setEstado(m.estado);
    setOpenInvite(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      if (editing) {
        const res = await actualizarMiembro({
          miembro_id: editing.id,
          rol_id: rolId,
          acceso_todos_emisores: todosEmisores,
          emisor_ids: todosEmisores ? [] : selectedEmisores,
          estado,
        });
        if (!res.success) toast.error(res.error);
        else {
          toast.success("Usuario actualizado");
          setOpenInvite(false);
        }
        return;
      }

      const res = await invitarUsuario({
        email,
        nombre_completo: nombre,
        rol_id: rolId,
        acceso_todos_emisores: todosEmisores,
        emisor_ids: todosEmisores ? [] : selectedEmisores,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Invitación enviada por correo");
        setOpenInvite(false);
      }
    });
  }

  const columns: ColumnDef<MiembroDetalle, unknown>[] = [
    {
      id: "usuario",
      header: "Usuario",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">
            {row.original.perfil?.nombre_completo || "Sin nombre"}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.original.perfil?.email ?? row.original.usuario_id}
          </p>
        </div>
      ),
    },
    {
      id: "rol",
      header: "Rol",
      cell: ({ row }) => row.original.rol?.nombre ?? "—",
    },
    {
      id: "emisores",
      header: "Emisores permitidos",
      cell: ({ row }) =>
        row.original.acceso_todos_emisores ? (
          <span className="text-xs font-medium text-primary">Todos</span>
        ) : row.original.emisor_ids.length === 0 ? (
          <span className="text-xs text-muted-foreground">Ninguno</span>
        ) : (
          <span className="text-xs">
            {row.original.emisor_ids
              .map((id) => emisorMap.get(id) ?? id)
              .join(", ")}
          </span>
        ),
    },
    {
      accessorKey: "estado",
      header: "Estado",
      cell: ({ row }) => <StatusBadge status={row.original.estado} />,
    },
    {
      id: "acciones",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => openEditSheet(row.original)}
            title="Editar acceso"
          >
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Usuarios y accesos</h1>
          <p className="text-sm text-muted-foreground">
            Invita miembros a la organización y define su rol y emisores permitidos.
          </p>
        </div>
        <Button onClick={openInviteSheet} data-testid="invite-user-button">
          <UserPlus className="mr-1.5 h-4 w-4" />
          Invitar usuario
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={miembros}
        searchPlaceholder="Buscar usuario..."
      />

      <FormSheet
        open={openInvite}
        onOpenChange={setOpenInvite}
        title={editing ? "Editar acceso de usuario" : "Invitar usuario"}
        description={
          editing
            ? "Modifica el rol o los emisores permitidos para este miembro."
            : "Recibirá un correo de invitación para activar su cuenta."
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="inv-nombre">Nombre completo *</Label>
                <Input
                  id="inv-nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Laura Comercial"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inv-email">Email *</Label>
                <Input
                  id="inv-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="comercial@empresa.es"
                  required
                />
              </div>
            </>
          ) : null}

          <div className="space-y-2">
            <Label>Rol</Label>
            <Select value={rolId} onValueChange={(v) => v && setRolId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecciona un rol" />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <Label htmlFor="usr-todos">Acceso a todos los emisores</Label>
              <p className="text-xs text-muted-foreground">
                Incluye emisores actuales y los que se creen en el futuro.
              </p>
            </div>
            <Switch
              id="usr-todos"
              checked={todosEmisores}
              onCheckedChange={setTodosEmisores}
            />
          </div>

          {!todosEmisores ? (
            <div className="space-y-2 rounded-md border p-3">
              <Label>Emisores permitidos</Label>
              {emisores.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aún no hay emisores creados.
                </p>
              ) : (
                <div className="space-y-2 pt-1">
                  {emisores.map((e) => (
                    <label
                      key={e.id}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={selectedEmisores.includes(e.id)}
                        onCheckedChange={() => toggleEmisor(e.id)}
                      />
                      <span>{e.nombre_fiscal}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        ({e.nif})
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpenInvite(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Guardando..."
                : editing
                  ? "Guardar cambios"
                  : "Enviar invitación"}
            </Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
