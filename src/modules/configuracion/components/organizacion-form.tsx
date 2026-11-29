"use client";

import * as React from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { actualizarOrganizacion } from "@/modules/configuracion/actions/configuracion";

const MODULOS = [
  { key: "clientes", label: "Clientes" },
  { key: "catalogo", label: "Catálogo y escandallos" },
  { key: "ventas", label: "Ventas" },
  { key: "facturacion", label: "Facturación" },
  { key: "finanzas", label: "Administración y finanzas" },
  { key: "stock", label: "Stock y trazabilidad" },
  { key: "produccion", label: "Producción" },
  { key: "compras", label: "Compras y proveedores" },
  { key: "informes", label: "Informes" },
];

interface OrganizacionFormProps {
  nombreInicial: string;
  nifInicial: string;
  modulosIniciales: Record<string, boolean>;
}

export function OrganizacionForm({
  nombreInicial,
  nifInicial,
  modulosIniciales,
}: OrganizacionFormProps) {
  const [nombre, setNombre] = React.useState(nombreInicial);
  const [nif, setNif] = React.useState(nifInicial);
  const [modulos, setModulos] = React.useState<Record<string, boolean>>(modulosIniciales);
  const [isPending, startTransition] = React.useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await actualizarOrganizacion({
        nombre,
        nif,
        modulos_activos: modulos,
      });
      if (!res.success) {
        toast.error(res.error);
      } else {
        toast.success("Organización actualizada");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Datos generales</CardTitle>
          <CardDescription>
            Identificación de tu cuenta en MyERP. Los datos fiscales de facturación se configuran por emisor.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="org-nombre">Nombre de la organización</Label>
            <Input
              id="org-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="org-nif">NIF / CIF (opcional)</Label>
            <Input
              id="org-nif"
              value={nif}
              onChange={(e) => setNif(e.target.value)}
              placeholder="B12345674"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Módulos activos</CardTitle>
          <CardDescription>
            Activa o desactiva módulos para simplificar la barra lateral de tu organización.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULOS.map((m) => (
            <div
              key={m.key}
              className="flex items-center justify-between rounded-md border p-3"
            >
              <Label htmlFor={`mod-${m.key}`} className="cursor-pointer font-normal">
                {m.label}
              </Label>
              <Switch
                id={`mod-${m.key}`}
                checked={modulos[m.key] ?? false}
                onCheckedChange={(checked) =>
                  setModulos((prev) => ({ ...prev, [m.key]: checked }))
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Guardando..." : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
