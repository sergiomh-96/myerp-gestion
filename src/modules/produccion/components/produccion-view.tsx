"use client";

import * as React from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormSheet } from "@/components/forms/form-sheet";
import { StatusBadge } from "@/components/layout/status-badge";
import {
  crearOrdenFabricacion,
  terminarOrdenFabricacion,
} from "@/modules/produccion/actions/produccion";

interface ProduccionViewProps {
  ordenes: Tables<"ordenes_fabricacion">[];
  escandallos: { id: string; articulo_id: string; version: number; estado: string }[];
  articulos: { id: string; referencia: string; nombre: string; tipo: string }[];
  almacenes: { id: string; codigo: string; nombre: string }[];
}

export function ProduccionView({
  ordenes,
  escandallos,
  articulos,
  almacenes,
}: ProduccionViewProps) {
  const [isPending, startTransition] = React.useTransition();
  const [openNew, setOpenNew] = React.useState(false);
  const [closingOf, setClosingOf] = React.useState<Tables<"ordenes_fabricacion"> | null>(
    null,
  );

  const artMap = new Map(articulos.map((a) => [a.id, a]));
  const ensamblables = articulos.filter((a) =>
    escandallos.some((e) => e.articulo_id === a.id),
  );

  const [codigo, setCodigo] = React.useState(
    `OF-2026-${String(ordenes.length + 1).padStart(3, "0")}`,
  );
  const [articuloId, setArticuloId] = React.useState(ensamblables[0]?.id ?? "");
  const [cantidad, setCantidad] = React.useState("10");
  const [almOrig, setAlmOrig] = React.useState(almacenes[0]?.id ?? "");
  const [almDest, setAlmDest] = React.useState(almacenes[0]?.id ?? "");
  const [loteSalida, setLoteSalida] = React.useState("");

  const escandalloParaArt =
    escandallos.find((e) => e.articulo_id === articuloId && e.estado === "vigente") ??
    escandallos.find((e) => e.articulo_id === articuloId);

  function handleCrear(e: React.FormEvent) {
    e.preventDefault();
    if (!escandalloParaArt) {
      toast.error("El artículo seleccionado no tiene escandallo");
      return;
    }
    startTransition(async () => {
      const res = await crearOrdenFabricacion({
        codigo,
        articulo_id: articuloId,
        escandallo_id: escandalloParaArt.id,
        cantidad: Number(cantidad),
        almacen_origen_id: almOrig,
        almacen_destino_id: almDest,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Orden de fabricación creada");
        setOpenNew(false);
      }
    });
  }

  function handleTerminar(e: React.FormEvent) {
    e.preventDefault();
    if (!closingOf) return;
    startTransition(async () => {
      const res = await terminarOrdenFabricacion({
        of_id: closingOf.id,
        codigo_lote_salida: loteSalida,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Fabricación terminada, stock y trazabilidad actualizados");
        setClosingOf(null);
        setLoteSalida("");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Producción</h1>
          <p className="text-sm text-muted-foreground">
            Órdenes de fabricación con consumo automático de escandallos y trazabilidad de lotes.
          </p>
        </div>
        <Button
          onClick={() => setOpenNew(true)}
          disabled={ensamblables.length === 0 || almacenes.length === 0}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Nueva orden de fabricación
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordenes.map((o) => {
                const art = artMap.get(o.articulo_id);
                return (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs font-medium">
                      {o.codigo}
                    </TableCell>
                    <TableCell className="font-medium">
                      {art ? `${art.referencia} — ${art.nombre}` : o.articulo_id}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{o.cantidad}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={o.estado === "terminada" ? "pagada" : "borrador"}
                        label={o.estado}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {o.estado !== "terminada" && o.estado !== "cancelada" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setClosingOf(o);
                            setLoteSalida(`LOTE-${o.codigo}`);
                          }}
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Terminar
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <FormSheet open={openNew} onOpenChange={setOpenNew} title="Nueva orden de fabricación">
        <form onSubmit={handleCrear} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="of-cod">Código OF *</Label>
            <Input
              id="of-cod"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Producto ensamblado</Label>
            <Select value={articuloId} onValueChange={(v) => v && setArticuloId(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ensamblables.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.referencia} — {a.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="of-cant">Cantidad a fabricar</Label>
            <Input
              id="of-cant"
              type="number"
              step="0.0001"
              className="tabular-nums"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Almacén materiales</Label>
              <Select value={almOrig} onValueChange={(v) => v && setAlmOrig(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {almacenes.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Almacén destino</Label>
              <Select value={almDest} onValueChange={(v) => v && setAlmDest(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {almacenes.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenNew(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              Crear orden
            </Button>
          </div>
        </form>
      </FormSheet>

      <FormSheet
        open={Boolean(closingOf)}
        onOpenChange={(o) => !o && setClosingOf(null)}
        title="Terminar orden de fabricación"
        description="Se descontarán los componentes del escandallo y se dará entrada al lote terminado."
      >
        <form onSubmit={handleTerminar} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="of-lote">Código de lote de salida *</Label>
            <Input
              id="of-lote"
              value={loteSalida}
              onChange={(e) => setLoteSalida(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setClosingOf(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              Confirmar y fabricar
            </Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
