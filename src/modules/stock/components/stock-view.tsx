"use client";

import * as React from "react";
import { ArrowLeftRight, GitBranch, Plus, Warehouse } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { formatCurrency } from "@/lib/math/money";
import {
  consultarTrazabilidadLote,
  crearAlmacen,
  realizarTraspasoStock,
  registrarMovimientoStock,
} from "@/modules/stock/actions/stock";

type TipoMov = Enums<"tipo_movimiento_stock">;

interface StockViewProps {
  almacenes: Tables<"almacenes">[];
  existencias: Tables<"existencias">[];
  movimientos: Tables<"movimientos_stock">[];
  lotes: Tables<"lotes">[];
  articulos: { id: string; referencia: string; nombre: string; unidad: string; traza: string }[];
}

export function StockView({
  almacenes,
  existencias,
  movimientos,
  lotes,
  articulos,
}: StockViewProps) {
  const [isPending, startTransition] = React.useTransition();
  const [openAlm, setOpenAlm] = React.useState(false);
  const [openMov, setOpenMov] = React.useState(false);
  const [openTrasp, setOpenTrasp] = React.useState(false);

  // Almacén
  const [aCod, setACod] = React.useState("ALM-01");
  const [aNombre, setANombre] = React.useState("");

  // Movimiento
  const [mArt, setMArt] = React.useState(articulos[0]?.id ?? "");
  const [mAlm, setMAlm] = React.useState(almacenes[0]?.id ?? "");
  const [mTipo, setMTipo] = React.useState<TipoMov>("compra");
  const [mCant, setMCant] = React.useState("1");
  const [mCoste, setMCoste] = React.useState("0");
  const [mLote, setMLote] = React.useState("");
  const [mNotas, setMNotas] = React.useState("");

  // Traspaso
  const [tArt, setTArt] = React.useState(articulos[0]?.id ?? "");
  const [tOrig, setTOrig] = React.useState(almacenes[0]?.id ?? "");
  const [tDest, setTDest] = React.useState(almacenes[1]?.id ?? "");
  const [tCant, setTCant] = React.useState("1");

  // Trazabilidad
  const [trazaLote, setTrazaLote] = React.useState("");
  const [trazaResult, setTrazaResult] = React.useState<{
    haciaAtras: { orden_codigo: string; componente_referencia: string; componente_nombre: string; lote_componente: string; cantidad_consumida: number }[];
    haciaDelante: { orden_codigo: string; producto_referencia: string; producto_nombre: string; lote_final: string; cantidad_consumida: number }[];
  } | null>(null);

  const artMap = new Map(articulos.map((a) => [a.id, a]));
  const almMap = new Map(almacenes.map((a) => [a.id, a]));
  const loteMap = new Map(lotes.map((l) => [l.id, l]));

  function handleCrearAlmacen(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearAlmacen({ codigo: aCod, nombre: aNombre, tipo: "normal" });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Almacén creado");
        setOpenAlm(false);
        setANombre("");
      }
    });
  }

  function handleMovimiento(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await registrarMovimientoStock({
        articulo_id: mArt,
        almacen_id: mAlm,
        tipo: mTipo,
        cantidad: Number(mCant),
        coste_unitario: Number(mCoste || 0),
        lote_codigo: mLote || null,
        notas: mNotas || null,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Movimiento registrado en libro mayor");
        setOpenMov(false);
        setMLote("");
        setMNotas("");
      }
    });
  }

  function handleTraspaso(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await realizarTraspasoStock({
        articulo_id: tArt,
        almacen_origen_id: tOrig,
        almacen_dest_id: tDest,
        cantidad: Number(tCant),
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Traspaso entre almacenes completado");
        setOpenTrasp(false);
      }
    });
  }

  function handleTrazabilidad(loteId: string) {
    setTrazaLote(loteId);
    startTransition(async () => {
      const res = await consultarTrazabilidadLote({ lote_id: loteId });
      if (!res.success) toast.error(res.error);
      else setTrazaResult(res.data);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Stock y trazabilidad</h1>
          <p className="text-sm text-muted-foreground">
            Almacenes, existencias por coste medio ponderado, libro mayor inmutable y lotes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpenAlm(true)}>
            <Warehouse className="mr-1.5 h-4 w-4" />
            Nuevo almacén
          </Button>
          {almacenes.length >= 2 ? (
            <Button variant="outline" size="sm" onClick={() => setOpenTrasp(true)}>
              <ArrowLeftRight className="mr-1.5 h-4 w-4" />
              Traspaso
            </Button>
          ) : null}
          <Button
            size="sm"
            onClick={() => setOpenMov(true)}
            disabled={almacenes.length === 0 || articulos.length === 0}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Registrar movimiento
          </Button>
        </div>
      </div>

      <Tabs defaultValue="existencias" className="space-y-4">
        <TabsList>
          <TabsTrigger value="existencias">Existencias ({existencias.length})</TabsTrigger>
          <TabsTrigger value="movimientos">Libro mayor ({movimientos.length})</TabsTrigger>
          <TabsTrigger value="trazabilidad">Lotes y trazabilidad ({lotes.length})</TabsTrigger>
          <TabsTrigger value="almacenes">Almacenes ({almacenes.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="existencias">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Artículo</TableHead>
                    <TableHead>Almacén</TableHead>
                    <TableHead className="text-right">Físico</TableHead>
                    <TableHead className="text-right">Disponible</TableHead>
                    <TableHead className="text-right">Coste medio</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {existencias.map((ex) => {
                    const art = artMap.get(ex.articulo_id);
                    const alm = almMap.get(ex.almacen_id);
                    return (
                      <TableRow key={ex.id}>
                        <TableCell>
                          <span className="font-mono text-xs text-muted-foreground">
                            {art?.referencia}
                          </span>{" "}
                          <span className="font-medium">{art?.nombre ?? ex.articulo_id}</span>
                        </TableCell>
                        <TableCell>{alm?.nombre ?? ex.almacen_id}</TableCell>
                        <TableCell className="text-right tabular-nums">{ex.fisico}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {ex.disponible}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(ex.coste_medio)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movimientos">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Artículo</TableHead>
                    <TableHead>Lote</TableHead>
                    <TableHead className="text-right">Cantidad</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movimientos.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {new Date(m.creado_en).toLocaleString("es-ES")}
                      </TableCell>
                      <TableCell className="capitalize">{m.tipo.replace("_", " ")}</TableCell>
                      <TableCell className="font-medium">
                        {artMap.get(m.articulo_id)?.referencia ?? m.articulo_id}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {m.lote_id ? loteMap.get(m.lote_id)?.codigo ?? "—" : "—"}
                      </TableCell>
                      <TableCell
                        className={`text-right font-semibold tabular-nums ${
                          m.cantidad > 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trazabilidad" className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Lotes registrados</CardTitle>
              <CardDescription>
                Haz clic en un lote para ver su trazabilidad hacia atrás y hacia delante.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              {lotes.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleTrazabilidad(l.id)}
                  className={`flex w-full items-center justify-between py-2.5 text-left text-sm hover:bg-muted/40 ${
                    trazaLote === l.id ? "font-semibold text-primary" : ""
                  }`}
                >
                  <div>
                    <p className="font-mono text-xs">{l.codigo}</p>
                    <p className="text-xs text-muted-foreground">
                      {artMap.get(l.articulo_id)?.nombre ?? l.articulo_id}
                    </p>
                  </div>
                  <GitBranch className="h-4 w-4 text-muted-foreground" />
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Árbol de trazabilidad</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {!trazaResult ? (
                <p className="text-muted-foreground">
                  Selecciona un lote de la lista para consultar sus componentes y productos afectados.
                </p>
              ) : (
                <>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                      Hacia atrás (componentes consumidos)
                    </p>
                    {trazaResult.haciaAtras.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Sin consumos registrados.</p>
                    ) : (
                      trazaResult.haciaAtras.map((r, i) => (
                        <div key={i} className="flex justify-between rounded border p-2 text-xs">
                          <span>
                            {r.componente_referencia} ({r.lote_componente}) · {r.orden_codigo}
                          </span>
                          <span className="tabular-nums font-medium">{r.cantidad_consumida}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                      Hacia delante (lotes fabricados con este lote)
                    </p>
                    {trazaResult.haciaDelante.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No consumido en fabricación aún.</p>
                    ) : (
                      trazaResult.haciaDelante.map((r, i) => (
                        <div key={i} className="flex justify-between rounded border p-2 text-xs">
                          <span>
                            {r.producto_referencia} ({r.lote_final}) · {r.orden_codigo}
                          </span>
                          <span className="tabular-nums font-medium">{r.cantidad_consumida}</span>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="almacenes">
          <Card>
            <CardContent className="divide-y pt-6">
              {almacenes.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{a.nombre}</p>
                    <p className="font-mono text-xs text-muted-foreground">{a.codigo}</p>
                  </div>
                  <span className="capitalize text-muted-foreground">{a.tipo}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FormSheet open={openAlm} onOpenChange={setOpenAlm} title="Nuevo almacén">
        <form onSubmit={handleCrearAlmacen} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="alm-cod">Código *</Label>
            <Input id="alm-cod" value={aCod} onChange={(e) => setACod(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="alm-nom">Nombre *</Label>
            <Input
              id="alm-nom"
              value={aNombre}
              onChange={(e) => setANombre(e.target.value)}
              placeholder="Almacén Principal"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenAlm(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              Guardar
            </Button>
          </div>
        </form>
      </FormSheet>

      <FormSheet open={openMov} onOpenChange={setOpenMov} title="Registrar movimiento de stock">
        <form onSubmit={handleMovimiento} className="space-y-4">
          <div className="space-y-2">
            <Label>Artículo</Label>
            <Select value={mArt} onValueChange={(v) => v && setMArt(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {articulos.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.referencia} — {a.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Almacén</Label>
              <Select value={mAlm} onValueChange={(v) => v && setMAlm(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {almacenes.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={mTipo} onValueChange={(v) => v && setMTipo(v as TipoMov)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="compra">Entrada por compra</SelectItem>
                  <SelectItem value="ajuste">Ajuste inventario</SelectItem>
                  <SelectItem value="venta">Salida venta</SelectItem>
                  <SelectItem value="devolucion">Devolución</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="mov-cant">Cantidad (negativo para salida)</Label>
              <Input
                id="mov-cant"
                type="number"
                step="0.0001"
                className="tabular-nums"
                value={mCant}
                onChange={(e) => setMCant(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mov-coste">Coste unitario</Label>
              <Input
                id="mov-coste"
                type="number"
                step="0.0001"
                className="tabular-nums"
                value={mCoste}
                onChange={(e) => setMCoste(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mov-lote">Código de lote (opcional / escáner)</Label>
            <Input
              id="mov-lote"
              value={mLote}
              onChange={(e) => setMLote(e.target.value)}
              placeholder="LOTE-2026-001"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mov-notas">Notas</Label>
            <Input id="mov-notas" value={mNotas} onChange={(e) => setMNotas(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenMov(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              Registrar
            </Button>
          </div>
        </form>
      </FormSheet>

      <FormSheet open={openTrasp} onOpenChange={setOpenTrasp} title="Traspaso entre almacenes">
        <form onSubmit={handleTraspaso} className="space-y-4">
          <div className="space-y-2">
            <Label>Artículo</Label>
            <Select value={tArt} onValueChange={(v) => v && setTArt(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {articulos.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.referencia} — {a.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Origen</Label>
              <Select value={tOrig} onValueChange={(v) => v && setTOrig(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {almacenes.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Destino</Label>
              <Select value={tDest} onValueChange={(v) => v && setTDest(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {almacenes.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tr-cant">Cantidad</Label>
            <Input
              id="tr-cant"
              type="number"
              step="0.0001"
              className="tabular-nums"
              value={tCant}
              onChange={(e) => setTCant(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenTrasp(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              Traspasar
            </Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
