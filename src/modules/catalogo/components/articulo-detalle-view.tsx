"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Calculator, CheckCircle2, Copy, Layers, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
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
import { StatusBadge } from "@/components/layout/status-badge";
import { formatCurrency } from "@/lib/math/money";
import { calculateMarginPercent } from "@/lib/math/bom";
import {
  activarEscandallo,
  anadirLineaEscandallo,
  anadirOperacionEscandallo,
  crearEscandallo,
  crearNuevaVersionEscandallo,
  guardarCosteArticulo,
  guardarVariante,
  recalcularCosteEscandallo,
} from "@/modules/catalogo/actions/catalogo";

interface ArticuloDetalleViewProps {
  articulo: Tables<"articulos">;
  variantes: Tables<"articulos_variantes">[];
  costeBase: Tables<"articulos_costes"> | null;
  escandallos: Tables<"escandallos">[];
  escandalloActivo: Tables<"escandallos"> | null;
  lineas: {
    id: string;
    componente_articulo_id: string;
    cantidad: number;
    unidad: string;
    merma_pct: number;
    opcional: boolean;
  }[];
  operaciones: {
    id: string;
    nombre: string;
    tiempo_minutos: number;
    coste_hora: number;
  }[];
  explosion: {
    nivel: number;
    componente_articulo_id: string;
    referencia: string;
    nombre: string;
    tipo: string;
    unidad: string;
    cantidad_neta: number;
    cantidad_con_merma: number;
    es_hoja: boolean;
  }[];
  dondeSeUsa: {
    escandallo_id: string;
    articulo_padre_id: string;
    referencia_padre: string;
    nombre_padre: string;
    version: number;
    estado: string;
    cantidad: number;
    merma_pct: number;
  }[];
  componentesDisponibles: {
    id: string;
    referencia: string;
    nombre: string;
    tipo: string;
    unidad: string;
  }[];
  puedeVerCostes: boolean;
  puedeEditar: boolean;
}

export function ArticuloDetalleView({
  articulo,
  variantes,
  costeBase,
  escandallos,
  escandalloActivo,
  lineas,
  operaciones,
  explosion,
  dondeSeUsa,
  componentesDisponibles,
  puedeVerCostes,
  puedeEditar,
}: ArticuloDetalleViewProps) {
  const [isPending, startTransition] = React.useTransition();

  // Variante nueva
  const [vSku, setVSku] = React.useState("");
  const [vNombre, setVNombre] = React.useState("");
  const [vPrecio, setVPrecio] = React.useState("");

  // Coste de compra
  const [costeInput, setCosteInput] = React.useState(
    String(costeBase?.coste_compra ?? 0),
  );

  // Nueva línea escandallo
  const [compId, setCompId] = React.useState(componentesDisponibles[0]?.id ?? "");
  const [cant, setCant] = React.useState("1");
  const [merma, setMerma] = React.useState("0");

  // Nueva operación escandallo
  const [opNombre, setOpNombre] = React.useState("");
  const [opMin, setOpMin] = React.useState("15");
  const [opCosteHora, setOpCosteHora] = React.useState("20");

  const compMap = new Map(componentesDisponibles.map((c) => [c.id, c]));
  const costeActual =
    costeBase?.coste_escandallo ?? costeBase?.coste_compra ?? 0;
  const margen = calculateMarginPercent(articulo.precio_venta, costeActual);

  function handleAddVariante(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarVariante({
        articulo_id: articulo.id,
        sku: vSku,
        nombre: vNombre,
        precio_venta: vPrecio ? Number(vPrecio) : null,
        atributos: {},
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Variante creada");
        setVSku("");
        setVNombre("");
        setVPrecio("");
      }
    });
  }

  function handleSaveCoste(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarCosteArticulo({
        articulo_id: articulo.id,
        coste_compra: Number(costeInput || 0),
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Coste actualizado");
    });
  }

  function handleCrearEscandallo() {
    startTransition(async () => {
      const res = await crearEscandallo({
        articulo_id: articulo.id,
        cantidad_base: 1,
        coste_indirecto: 0,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Escandallo V1 creado en borrador");
    });
  }

  function handleAddLinea(e: React.FormEvent) {
    e.preventDefault();
    if (!escandalloActivo) return;
    startTransition(async () => {
      const comp = compMap.get(compId);
      const res = await anadirLineaEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_padre_id: articulo.id,
        componente_articulo_id: compId,
        cantidad: Number(cant),
        unidad: comp?.unidad ?? "ud",
        merma_pct: Number(merma || 0),
        opcional: false,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Componente añadido al escandallo");
        setCant("1");
        setMerma("0");
      }
    });
  }

  function handleAddOperacion(e: React.FormEvent) {
    e.preventDefault();
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await anadirOperacionEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_padre_id: articulo.id,
        nombre: opNombre,
        tiempo_minutos: Number(opMin),
        coste_hora: Number(opCosteHora),
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Operación añadida");
        setOpNombre("");
      }
    });
  }

  function handleRecalcularCoste() {
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await recalcularCosteEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else if (res.data) {
        toast.success(
          `Coste calculado: ${formatCurrency(res.data.coste_unitario)} (mat: ${formatCurrency(res.data.coste_materiales)}, ops: ${formatCurrency(res.data.coste_operaciones)})`,
        );
      }
    });
  }

  function handleActivar() {
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await activarEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Escandallo marcado como vigente");
    });
  }

  function handleNuevaVersion() {
    if (!escandalloActivo) return;
    startTransition(async () => {
      const res = await crearNuevaVersionEscandallo({
        escandallo_id: escandalloActivo.id,
        articulo_id: articulo.id,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Nueva versión creada en borrador");
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href="/catalogo"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al catálogo
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-medium">
            {articulo.referencia}
          </span>
          <h1 className="text-2xl font-semibold">{articulo.nombre}</h1>
          <StatusBadge status={articulo.activo ? "activo" : "inactivo"} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Precio de venta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatCurrency(articulo.precio_venta)}
            </p>
          </CardContent>
        </Card>

        {puedeVerCostes ? (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Coste unitario ({costeBase?.coste_escandallo != null ? "escandallo" : "compra"})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tabular-nums">
                  {formatCurrency(costeActual)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Margen teórico
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tabular-nums">
                  {margen ? `${margen.toFixed(1)} %` : "—"}
                </p>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      <Tabs defaultValue={articulo.tipo === "ensamblado" ? "escandallo" : "general"} className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="variantes">Variantes ({variantes.length})</TabsTrigger>
          <TabsTrigger value="escandallo">
            Escandallo / BOM ({escandallos.length})
          </TabsTrigger>
          <TabsTrigger value="donde">Dónde se usa ({dondeSeUsa.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Propiedades</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tipo</span>
                <span className="font-medium capitalize">{articulo.tipo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Unidad</span>
                <span>{articulo.unidad}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Trazabilidad</span>
                <span className="capitalize">{articulo.traza}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Controla stock</span>
                <span>{articulo.controla_stock ? "Sí" : "No"}</span>
              </div>
            </CardContent>
          </Card>

          {puedeVerCostes ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Coste de compra</CardTitle>
                <CardDescription>
                  Solo visible para roles con permiso de costes (protegido por RLS).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveCoste} className="flex items-end gap-2">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="coste-upd">Coste unitario (EUR)</Label>
                    <Input
                      id="coste-upd"
                      type="number"
                      step="0.0001"
                      className="tabular-nums"
                      value={costeInput}
                      onChange={(e) => setCosteInput(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={isPending}>
                    Guardar
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="variantes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Variantes (SKU)</CardTitle>
              <CardDescription>
                Color, voltaje, versión de firmware o formato de empaquetado.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {variantes.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>SKU</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead>PVP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {variantes.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-mono text-xs">{v.sku}</TableCell>
                        <TableCell className="font-medium">{v.nombre}</TableCell>
                        <TableCell className="tabular-nums">
                          {formatCurrency(v.precio_venta ?? articulo.precio_venta)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground">Sin variantes definidas.</p>
              )}

              {puedeEditar ? (
                <form onSubmit={handleAddVariante} className="grid gap-2 border-t pt-4 sm:grid-cols-4">
                  <Input
                    placeholder="SKU (ej. TERM-BLANCO)"
                    value={vSku}
                    onChange={(e) => setVSku(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="Nombre (ej. Blanco 230V)"
                    value={vNombre}
                    onChange={(e) => setVNombre(e.target.value)}
                    required
                  />
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="PVP opcional"
                    className="tabular-nums"
                    value={vPrecio}
                    onChange={(e) => setVPrecio(e.target.value)}
                  />
                  <Button type="submit" disabled={isPending}>
                    <Plus className="mr-1 h-4 w-4" />
                    Añadir variante
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="escandallo" className="space-y-4">
          {!escandalloActivo ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                <Layers className="mb-3 h-8 w-8 text-muted-foreground" />
                <p className="font-medium">Este artículo todavía no tiene escandallo</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Crea una receta multinivel con sus componentes, mermas y operaciones.
                </p>
                {puedeEditar ? (
                  <Button className="mt-4" onClick={handleCrearEscandallo} disabled={isPending}>
                    Crear escandallo V1
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-4">
                <div className="flex items-center gap-3">
                  <span className="font-semibold">
                    Versión V{escandalloActivo.version}
                  </span>
                  <StatusBadge
                    status={
                      escandalloActivo.estado === "vigente"
                        ? "activo"
                        : escandalloActivo.estado === "borrador"
                          ? "borrador"
                          : "inactivo"
                    }
                    label={escandalloActivo.estado}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {puedeVerCostes ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRecalcularCoste}
                      disabled={isPending}
                    >
                      <Calculator className="mr-1.5 h-4 w-4" />
                      Recalcular coste
                    </Button>
                  ) : null}
                  {puedeEditar && escandalloActivo.estado === "borrador" ? (
                    <Button size="sm" onClick={handleActivar} disabled={isPending}>
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                      Marcar vigente
                    </Button>
                  ) : null}
                  {puedeEditar ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleNuevaVersion}
                      disabled={isPending}
                    >
                      <Copy className="mr-1.5 h-4 w-4" />
                      Nueva versión
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* Líneas directas del escandallo */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Componentes directos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Componente</TableHead>
                        <TableHead className="text-right">Cantidad</TableHead>
                        <TableHead className="text-right">Merma %</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lineas.map((l) => {
                        const c = compMap.get(l.componente_articulo_id);
                        return (
                          <TableRow key={l.id}>
                            <TableCell>
                              <span className="font-mono text-xs text-muted-foreground">
                                {c?.referencia ?? "—"}
                              </span>{" "}
                              <span className="font-medium">{c?.nombre ?? l.componente_articulo_id}</span>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {l.cantidad} {l.unidad}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {l.merma_pct} %
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>

                  {puedeEditar ? (
                    <form onSubmit={handleAddLinea} className="grid gap-2 border-t pt-4 sm:grid-cols-4">
                      <Select value={compId} onValueChange={(v) => v && setCompId(v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Componente" />
                        </SelectTrigger>
                        <SelectContent>
                          {componentesDisponibles.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.referencia} — {c.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        step="0.0001"
                        placeholder="Cantidad"
                        className="tabular-nums"
                        value={cant}
                        onChange={(e) => setCant(e.target.value)}
                        required
                      />
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Merma %"
                        className="tabular-nums"
                        value={merma}
                        onChange={(e) => setMerma(e.target.value)}
                      />
                      <Button type="submit" disabled={isPending || !compId}>
                        <Plus className="mr-1 h-4 w-4" />
                        Añadir línea
                      </Button>
                    </form>
                  ) : null}
                </CardContent>
              </Card>

              {/* Explosión multinivel */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Explosión multinivel (1 unidad)</CardTitle>
                  <CardDescription>
                    Árbol completo calculado en PostgreSQL con mermas acumuladas.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {explosion.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Añade líneas para ver la explosión.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nivel</TableHead>
                          <TableHead>Componente</TableHead>
                          <TableHead className="text-right">Cant. neta</TableHead>
                          <TableHead className="text-right">Con merma</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {explosion.map((row, idx) => (
                          <TableRow key={`${row.componente_articulo_id}-${idx}`}>
                            <TableCell className="tabular-nums">N{row.nivel}</TableCell>
                            <TableCell style={{ paddingLeft: `${row.nivel * 12}px` }}>
                              <span className="font-mono text-xs text-muted-foreground">
                                {row.referencia}
                              </span>{" "}
                              <span className={row.es_hoja ? "" : "font-semibold"}>
                                {row.nombre}
                              </span>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {row.cantidad_neta} {row.unidad}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {row.cantidad_con_merma} {row.unidad}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* Operaciones opcionales */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Operaciones (mano de obra)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {operaciones.map((op) => (
                    <div key={op.id} className="flex justify-between rounded-md border p-2.5 text-sm">
                      <span className="font-medium">{op.nombre}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {op.tiempo_minutos} min · {formatCurrency(op.coste_hora)}/h
                      </span>
                    </div>
                  ))}
                  {puedeEditar ? (
                    <form onSubmit={handleAddOperacion} className="grid gap-2 border-t pt-4 sm:grid-cols-4">
                      <Input
                        placeholder="Operación (ej. Programación firmware)"
                        value={opNombre}
                        onChange={(e) => setOpNombre(e.target.value)}
                        required
                      />
                      <Input
                        type="number"
                        placeholder="Minutos"
                        className="tabular-nums"
                        value={opMin}
                        onChange={(e) => setOpMin(e.target.value)}
                      />
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="EUR/hora"
                        className="tabular-nums"
                        value={opCosteHora}
                        onChange={(e) => setOpCosteHora(e.target.value)}
                      />
                      <Button type="submit" variant="outline" disabled={isPending}>
                        <Plus className="mr-1 h-4 w-4" />
                        Añadir operación
                      </Button>
                    </form>
                  ) : null}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="donde">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dónde se usa este artículo</CardTitle>
              <CardDescription>
                Escandallos en los que aparece como componente.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {dondeSeUsa.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No se utiliza en ningún escandallo todavía.
                </p>
              ) : (
                <div className="divide-y">
                  {dondeSeUsa.map((d) => (
                    <div key={d.escandallo_id} className="flex items-center justify-between py-2.5 text-sm">
                      <Link
                        href={`/catalogo/${d.articulo_padre_id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {d.referencia_padre} — {d.nombre_padre} (V{d.version})
                      </Link>
                      <span className="tabular-nums text-muted-foreground">
                        {d.cantidad} ud · merma {d.merma_pct}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
