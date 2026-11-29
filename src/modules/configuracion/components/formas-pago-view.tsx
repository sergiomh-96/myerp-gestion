"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { guardarFormaPago } from "@/modules/configuracion/actions/configuracion";

type FormaPago = Tables<"formas_pago">;
type PlazoPago = Tables<"plazos_pago">;
type TipoForma = Enums<"tipo_forma_pago">;

export function FormasPagoView({
  formas,
  plazos,
}: {
  formas: FormaPago[];
  plazos: PlazoPago[];
}) {
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [nombre, setNombre] = React.useState("");
  const [tipo, setTipo] = React.useState<TipoForma>("transferencia");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarFormaPago({
        nombre,
        tipo,
        por_defecto: false,
        activa: true,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Forma de pago creada");
        setOpen(false);
        setNombre("");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Formas y plazos de pago</h1>
          <p className="text-sm text-muted-foreground">
            Condiciones disponibles para clientes, presupuestos, facturas y vencimientos.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Nueva forma de pago
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Formas de pago</CardTitle>
            <CardDescription>Medios aceptados de cobro y pago</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {formas.map((f) => (
              <div key={f.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-sm font-medium">{f.nombre}</p>
                  <p className="text-xs capitalize text-muted-foreground">{f.tipo}</p>
                </div>
                <StatusBadge status={f.activa ? "activo" : "inactivo"} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Plazos de pago</CardTitle>
            <CardDescription>Reglas de generación automática de vencimientos</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {plazos.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-sm font-medium">{p.nombre}</p>
                  <p className="text-xs text-muted-foreground">
                    {Array.isArray(p.vencimientos)
                      ? `${p.vencimientos.length} vencimiento(s)`
                      : "Personalizado"}
                  </p>
                </div>
                <StatusBadge status={p.activo ? "activo" : "inactivo"} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <FormSheet open={open} onOpenChange={setOpen} title="Nueva forma de pago">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="fp-nombre">Nombre</Label>
            <Input
              id="fp-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Stripe / Pasarela web"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={(v) => v && setTipo(v as TipoForma)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="transferencia">Transferencia</SelectItem>
                <SelectItem value="tarjeta">Tarjeta</SelectItem>
                <SelectItem value="domiciliacion">Domiciliación</SelectItem>
                <SelectItem value="efectivo">Efectivo</SelectItem>
                <SelectItem value="pasarela">Pasarela</SelectItem>
                <SelectItem value="otro">Otro</SelectItem>
              </SelectContent>
            </Select>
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
