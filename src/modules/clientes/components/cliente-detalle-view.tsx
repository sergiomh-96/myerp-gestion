"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { StatusBadge } from "@/components/layout/status-badge";
import {
  crearNotaEntidad,
  guardarCondicionesCliente,
  guardarContactoCliente,
  guardarDireccionCliente,
} from "@/modules/clientes/actions/clientes";

type RegimenFiscal = Enums<"regimen_fiscal_cliente">;
type TipoDireccion = Enums<"tipo_direccion">;

interface ClienteDetalleViewProps {
  cliente: Tables<"clientes">;
  contactos: Tables<"clientes_contactos">[];
  direcciones: Tables<"clientes_direcciones">[];
  condiciones: Tables<"clientes_condiciones"> | null;
  notas: Tables<"notas">[];
  catalogos: {
    formasPago: { id: string; nombre: string }[];
    plazosPago: { id: string; nombre: string }[];
    tarifas: { id: string; nombre: string }[];
    irpf: { id: string; nombre: string }[];
  };
}

export function ClienteDetalleView({
  cliente,
  contactos,
  direcciones,
  condiciones,
  notas,
  catalogos,
}: ClienteDetalleViewProps) {
  const [isPending, startTransition] = React.useTransition();

  // Condiciones fiscales
  const [regimen, setRegimen] = React.useState<RegimenFiscal>(
    condiciones?.regimen_fiscal ?? "iva_general",
  );
  const [formaPagoId, setFormaPagoId] = React.useState(condiciones?.forma_pago_id ?? "");
  const [plazoPagoId, setPlazoPagoId] = React.useState(condiciones?.plazo_pago_id ?? "");
  const [tarifaId, setTarifaId] = React.useState(condiciones?.tarifa_id ?? "");
  const [descuento, setDescuento] = React.useState(String(condiciones?.descuento_pct ?? 0));
  const [aplicaIrpf, setAplicaIrpf] = React.useState(condiciones?.aplica_irpf ?? false);
  const [irpfId, setIrpfId] = React.useState(condiciones?.irpf_id ?? "");
  const [iban, setIban] = React.useState(condiciones?.iban ?? "");

  // Nuevo contacto
  const [cNombre, setCNombre] = React.useState("");
  const [cCargo, setCCargo] = React.useState("");
  const [cEmail, setCEmail] = React.useState("");
  const [cTel, setCTel] = React.useState("");

  // Nueva dirección
  const [dTipo, setDTipo] = React.useState<TipoDireccion>("ambas");
  const [dDir, setDDir] = React.useState("");
  const [dCp, setDCp] = React.useState("");
  const [dCiudad, setDCiudad] = React.useState("");
  const [dPais, setDPais] = React.useState("ES");

  // Nueva nota
  const [notaTexto, setNotaTexto] = React.useState("");

  function handleSaveCondiciones(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarCondicionesCliente({
        cliente_id: cliente.id,
        forma_pago_id: formaPagoId || null,
        plazo_pago_id: plazoPagoId || null,
        tarifa_id: tarifaId || null,
        descuento_pct: Number(descuento || 0),
        regimen_fiscal: regimen,
        aplica_irpf: aplicaIrpf,
        irpf_id: aplicaIrpf ? irpfId || null : null,
        iban: iban || null,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Condiciones fiscales guardadas");
    });
  }

  function handleAddContacto(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarContactoCliente({
        cliente_id: cliente.id,
        nombre: cNombre,
        cargo: cCargo || null,
        email: cEmail || null,
        telefono: cTel || null,
        es_principal: contactos.length === 0,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Contacto añadido");
        setCNombre("");
        setCCargo("");
        setCEmail("");
        setCTel("");
      }
    });
  }

  function handleAddDireccion(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarDireccionCliente({
        cliente_id: cliente.id,
        tipo: dTipo,
        direccion: dDir,
        codigo_postal: dCp || null,
        ciudad: dCiudad || null,
        pais: dPais || "ES",
        es_principal: direcciones.length === 0,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Dirección añadida");
        setDDir("");
        setDCp("");
        setDCiudad("");
      }
    });
  }

  function handleAddNota(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearNotaEntidad({
        entidad_tipo: "cliente",
        entidad_id: cliente.id,
        contenido: notaTexto,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Nota registrada");
        setNotaTexto("");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/clientes"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a clientes
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{cliente.nombre}</h1>
            <StatusBadge
              status={cliente.estado === "activo" ? "activo" : "inactivo"}
              label={cliente.estado}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {cliente.nif ? `NIF: ${cliente.nif} · ` : ""}
            {cliente.email || "Sin email"} · {cliente.telefono || "Sin teléfono"}
          </p>
        </div>
      </div>

      <Tabs defaultValue="resumen" className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          <TabsTrigger value="contactos">
            Contactos y direcciones ({contactos.length + direcciones.length})
          </TabsTrigger>
          <TabsTrigger value="condiciones">Condiciones fiscales</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
          <TabsTrigger value="notas">Actividad y notas ({notas.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="resumen">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Régimen fiscal
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold capitalize">
                  {(condiciones?.regimen_fiscal ?? "iva_general").replace("_", " ")}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Descuento general
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold tabular-nums">
                  {condiciones?.descuento_pct ?? 0} %
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Cobros pendientes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">Disponible en Fase 2</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="contactos" className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Personas de contacto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {contactos.map((c) => (
                <div key={c.id} className="rounded-md border p-3 text-sm">
                  <p className="font-medium">
                    {c.nombre} {c.cargo ? `· ${c.cargo}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.email || "—"} · {c.telefono || "—"}
                  </p>
                </div>
              ))}
              <form onSubmit={handleAddContacto} className="space-y-3 border-t pt-4">
                <p className="text-xs font-medium text-muted-foreground">Añadir contacto</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Nombre *"
                    value={cNombre}
                    onChange={(e) => setCNombre(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="Cargo"
                    value={cCargo}
                    onChange={(e) => setCCargo(e.target.value)}
                  />
                  <Input
                    placeholder="Email"
                    type="email"
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                  />
                  <Input
                    placeholder="Teléfono"
                    value={cTel}
                    onChange={(e) => setCTel(e.target.value)}
                  />
                </div>
                <Button size="sm" type="submit" disabled={isPending}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Añadir contacto
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Direcciones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {direcciones.map((d) => (
                <div key={d.id} className="rounded-md border p-3 text-sm">
                  <p className="font-medium capitalize">
                    {d.tipo} · {d.pais}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {d.direccion}, {d.codigo_postal} {d.ciudad}
                  </p>
                </div>
              ))}
              <form onSubmit={handleAddDireccion} className="space-y-3 border-t pt-4">
                <p className="text-xs font-medium text-muted-foreground">Añadir dirección</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Select
                    value={dTipo}
                    onValueChange={(v) => v && setDTipo(v as TipoDireccion)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ambas">Facturación y entrega</SelectItem>
                      <SelectItem value="facturacion">Solo facturación</SelectItem>
                      <SelectItem value="entrega">Solo entrega</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="País (ES)"
                    maxLength={2}
                    value={dPais}
                    onChange={(e) => setDPais(e.target.value.toUpperCase())}
                  />
                </div>
                <Input
                  placeholder="Dirección *"
                  value={dDir}
                  onChange={(e) => setDDir(e.target.value)}
                  required
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Código postal"
                    value={dCp}
                    onChange={(e) => setDCp(e.target.value)}
                  />
                  <Input
                    placeholder="Ciudad"
                    value={dCiudad}
                    onChange={(e) => setDCiudad(e.target.value)}
                  />
                </div>
                <Button size="sm" type="submit" disabled={isPending}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Añadir dirección
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="condiciones">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Condiciones fiscales y de pago</CardTitle>
              <CardDescription>
                Se aplicarán automáticamente en presupuestos, pedidos y facturas de este cliente.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveCondiciones} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Régimen fiscal</Label>
                    <Select
                      value={regimen}
                      onValueChange={(v) => v && setRegimen(v as RegimenFiscal)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="iva_general">IVA general</SelectItem>
                        <SelectItem value="recargo_equivalencia">
                          Recargo de equivalencia
                        </SelectItem>
                        <SelectItem value="exento">Exento</SelectItem>
                        <SelectItem value="intracomunitario">Intracomunitario</SelectItem>
                        <SelectItem value="exportacion">Exportación</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cond-dto">Descuento general (%)</Label>
                    <Input
                      id="cond-dto"
                      type="number"
                      step="0.01"
                      className="tabular-nums"
                      value={descuento}
                      onChange={(e) => setDescuento(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Forma de pago</Label>
                    <Select
                      value={formaPagoId || "none"}
                      onValueChange={(v) =>
                        setFormaPagoId(!v || v === "none" ? "" : v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Por defecto" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Por defecto</SelectItem>
                        {catalogos.formasPago.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Plazo de pago</Label>
                    <Select
                      value={plazoPagoId || "none"}
                      onValueChange={(v) =>
                        setPlazoPagoId(!v || v === "none" ? "" : v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Por defecto" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Por defecto</SelectItem>
                        {catalogos.plazosPago.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Tarifa asignada</Label>
                    <Select
                      value={tarifaId || "none"}
                      onValueChange={(v) => setTarifaId(!v || v === "none" ? "" : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tarifa general" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Tarifa general</SelectItem>
                        {catalogos.tarifas.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cond-iban">IBAN cliente</Label>
                    <Input
                      id="cond-iban"
                      value={iban}
                      onChange={(e) => setIban(e.target.value)}
                      placeholder="ES91 2100 ..."
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border p-3">
                  <Label htmlFor="cond-irpf">Aplicar retención IRPF</Label>
                  <Switch
                    id="cond-irpf"
                    checked={aplicaIrpf}
                    onCheckedChange={setAplicaIrpf}
                  />
                </div>

                {aplicaIrpf ? (
                  <div className="space-y-2">
                    <Label>Tipo de IRPF</Label>
                    <Select
                      value={irpfId || "none"}
                      onValueChange={(v) => setIrpfId(!v || v === "none" ? "" : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona IRPF" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Por defecto del emisor</SelectItem>
                        {catalogos.irpf.map((i) => (
                          <SelectItem key={i.id} value={i.id}>
                            {i.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button type="submit" disabled={isPending}>
                    {isPending ? "Guardando..." : "Guardar condiciones"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documentos">
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Los presupuestos, pedidos, albaranes y facturas de este cliente aparecerán aquí en la Fase 2.
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notas" className="space-y-4">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <form onSubmit={handleAddNota} className="space-y-2">
                <Textarea
                  rows={3}
                  placeholder="Añadir nota sobre llamadas, acuerdos o seguimiento..."
                  value={notaTexto}
                  onChange={(e) => setNotaTexto(e.target.value)}
                  required
                />
                <Button size="sm" type="submit" disabled={isPending}>
                  Añadir nota
                </Button>
              </form>
              <div className="space-y-2 pt-2">
                {notas.map((n) => (
                  <div key={n.id} className="rounded-md border bg-muted/20 p-3 text-sm">
                    <p>{n.contenido}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {new Date(n.creado_en).toLocaleString("es-ES")}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
