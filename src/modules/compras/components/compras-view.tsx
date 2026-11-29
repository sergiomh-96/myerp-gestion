"use client";

import * as React from "react";
import { PackageCheck, Plus, Truck } from "lucide-react";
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
import { FormSheet } from "@/components/forms/form-sheet";
import { StatusBadge } from "@/components/layout/status-badge";
import { formatCurrency } from "@/lib/math/money";
import {
  crearPedidoCompra,
  crearProveedor,
  recibirPedidoCompra,
} from "@/modules/compras/actions/compras";

interface ComprasViewProps {
  pedidos: Tables<"pedidos_compra">[];
  proveedores: Tables<"proveedores">[];
  almacenes: { id: string; codigo: string; nombre: string }[];
  articulos: { id: string; referencia: string; nombre: string }[];
  reposicion: {
    articulo_id: string;
    referencia: string;
    nombre: string;
    stock_disponible: number;
    stock_minimo: number;
    necesidad_of: number;
    en_pedido_compra: number;
    cantidad_sugerida: number;
  }[];
}

export function ComprasView({
  pedidos,
  proveedores,
  almacenes,
  articulos,
  reposicion,
}: ComprasViewProps) {
  const [isPending, startTransition] = React.useTransition();
  const [openProv, setOpenProv] = React.useState(false);
  const [openPed, setOpenPed] = React.useState(false);
  const [receiving, setReceiving] = React.useState<Tables<"pedidos_compra"> | null>(null);

  const provMap = new Map(proveedores.map((p) => [p.id, p]));

  // Proveedor
  const [pNombre, setPNombre] = React.useState("");
  const [pNif, setPNif] = React.useState("");
  const [pEmail, setPEmail] = React.useState("");
  const [pPlazo, setPPlazo] = React.useState("7");

  // Pedido
  const [codigo, setCodigo] = React.useState(
    `PC-2026-${String(pedidos.length + 1).padStart(3, "0")}`,
  );
  const [provId, setProvId] = React.useState(proveedores[0]?.id ?? "");
  const [almId, setAlmId] = React.useState(almacenes[0]?.id ?? "");
  const [artId, setArtId] = React.useState(articulos[0]?.id ?? "");
  const [cant, setCant] = React.useState("10");
  const [coste, setCoste] = React.useState("0");
  const [loteRec, setLoteRec] = React.useState("");

  function handleCrearProv(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearProveedor({
        nombre: pNombre,
        nif: pNif || null,
        email: pEmail || null,
        plazo_entrega_dias: Number(pPlazo || 0),
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Proveedor creado");
        setOpenProv(false);
        setPNombre("");
        setPNif("");
        setPEmail("");
      }
    });
  }

  function handleCrearPedido(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearPedidoCompra({
        codigo,
        proveedor_id: provId,
        almacen_destino_id: almId,
        articulo_id: artId,
        cantidad_pedida: Number(cant),
        coste_unitario: Number(coste || 0),
        iva_pct: 21,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Pedido de compra creado");
        setOpenPed(false);
      }
    });
  }

  function handleRecibir(e: React.FormEvent) {
    e.preventDefault();
    if (!receiving) return;
    startTransition(async () => {
      const res = await recibirPedidoCompra({
        pedido_id: receiving.id,
        codigo_lote: loteRec || null,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Recepción completada: stock y coste actualizados");
        setReceiving(null);
        setLoteRec("");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Compras y proveedores</h1>
          <p className="text-sm text-muted-foreground">
            Pedidos de compra, recepciones con lote y reposición sugerida por stock mínimo y fabricación.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpenProv(true)}>
            <Truck className="mr-1.5 h-4 w-4" />
            Nuevo proveedor
          </Button>
          <Button
            size="sm"
            onClick={() => setOpenPed(true)}
            disabled={proveedores.length === 0 || almacenes.length === 0 || articulos.length === 0}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Nuevo pedido de compra
          </Button>
        </div>
      </div>

      <Tabs defaultValue="pedidos" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pedidos">Pedidos de compra ({pedidos.length})</TabsTrigger>
          <TabsTrigger value="reposicion">
            Reposición sugerida ({reposicion.length})
          </TabsTrigger>
          <TabsTrigger value="proveedores">Proveedores ({proveedores.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pedidos">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead>Proveedor</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pedidos.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {p.codigo}
                      </TableCell>
                      <TableCell className="font-medium">
                        {provMap.get(p.proveedor_id)?.nombre ?? p.proveedor_id}
                      </TableCell>
                      <TableCell className="tabular-nums">{p.fecha_pedido}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatCurrency(p.total)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={p.estado === "recibido" ? "pagada" : "borrador"}
                          label={p.estado}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {p.estado !== "recibido" && p.estado !== "cancelado" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReceiving(p);
                              setLoteRec(`LOTE-${p.codigo}`);
                            }}
                          >
                            <PackageCheck className="mr-1 h-3.5 w-3.5" />
                            Recibir
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reposicion">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reposición sugerida</CardTitle>
              <CardDescription>
                Calculada a partir del stock mínimo y las necesidades de órdenes de fabricación activas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Artículo</TableHead>
                    <TableHead className="text-right">Disponible</TableHead>
                    <TableHead className="text-right">Mínimo</TableHead>
                    <TableHead className="text-right">Necesidad OF</TableHead>
                    <TableHead className="text-right">Sugerido pedir</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reposicion.map((r) => (
                    <TableRow key={r.articulo_id}>
                      <TableCell>
                        <span className="font-mono text-xs text-muted-foreground">
                          {r.referencia}
                        </span>{" "}
                        <span className="font-medium">{r.nombre}</span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.stock_disponible}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.stock_minimo}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.necesidad_of}</TableCell>
                      <TableCell className="text-right font-semibold text-amber-700 tabular-nums">
                        {r.cantidad_sugerida}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setArtId(r.articulo_id);
                            setCant(String(r.cantidad_sugerida));
                            setOpenPed(true);
                          }}
                        >
                          Pedir
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="proveedores">
          <Card>
            <CardContent className="divide-y pt-6">
              {proveedores.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{p.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.nif || "Sin NIF"} · {p.email || "Sin email"}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {p.plazo_entrega_dias ? `${p.plazo_entrega_dias} días` : "—"}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FormSheet open={openProv} onOpenChange={setOpenProv} title="Nuevo proveedor">
        <form onSubmit={handleCrearProv} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pr-nom">Nombre *</Label>
            <Input id="pr-nom" value={pNombre} onChange={(e) => setPNombre(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pr-nif">NIF / CIF</Label>
              <Input id="pr-nif" value={pNif} onChange={(e) => setPNif(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pr-plazo">Plazo entrega (días)</Label>
              <Input
                id="pr-plazo"
                type="number"
                className="tabular-nums"
                value={pPlazo}
                onChange={(e) => setPPlazo(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pr-email">Email</Label>
            <Input id="pr-email" type="email" value={pEmail} onChange={(e) => setPEmail(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenProv(false)}>Cancelar</Button>
            <Button type="submit" disabled={isPending}>Guardar</Button>
          </div>
        </form>
      </FormSheet>

      <FormSheet open={openPed} onOpenChange={setOpenPed} title="Nuevo pedido de compra">
        <form onSubmit={handleCrearPedido} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pc-cod">Código *</Label>
            <Input id="pc-cod" value={codigo} onChange={(e) => setCodigo(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Proveedor</Label>
              <Select value={provId} onValueChange={(v) => v && setProvId(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {proveedores.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Almacén destino</Label>
              <Select value={almId} onValueChange={(v) => v && setAlmId(v)}>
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
            <Label>Artículo</Label>
            <Select value={artId} onValueChange={(v) => v && setArtId(v)}>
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
              <Label htmlFor="pc-cant">Cantidad</Label>
              <Input
                id="pc-cant"
                type="number"
                step="0.0001"
                className="tabular-nums"
                value={cant}
                onChange={(e) => setCant(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pc-coste">Coste unitario</Label>
              <Input
                id="pc-coste"
                type="number"
                step="0.0001"
                className="tabular-nums"
                value={coste}
                onChange={(e) => setCoste(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenPed(false)}>Cancelar</Button>
            <Button type="submit" disabled={isPending}>Crear pedido</Button>
          </div>
        </form>
      </FormSheet>

      <FormSheet
        open={Boolean(receiving)}
        onOpenChange={(o) => !o && setReceiving(null)}
        title="Recibir pedido en almacén"
        description="Se generarán las entradas en el libro mayor de stock y se actualizará el coste."
      >
        <form onSubmit={handleRecibir} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rec-lote">Código de lote recibido (opcional)</Label>
            <Input
              id="rec-lote"
              value={loteRec}
              onChange={(e) => setLoteRec(e.target.value)}
              placeholder="LOTE-PROV-2026"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReceiving(null)}>Cancelar</Button>
            <Button type="submit" disabled={isPending}>Confirmar recepción</Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
