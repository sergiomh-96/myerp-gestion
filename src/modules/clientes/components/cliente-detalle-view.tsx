"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Plus } from "lucide-react";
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
import { PROVINCIAS_ESPANA, SECTORES_CLIENTE, type SectorCliente } from "@/lib/constants/spain";
import {
  crearNotaEntidad,
  duplicarCliente,
  guardarCliente,
  guardarCondicionesCliente,
  guardarContactoCliente,
  guardarDireccionCliente,
} from "@/modules/clientes/actions/clientes";

type RegimenFiscal = Enums<"regimen_fiscal_cliente">;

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
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // Datos principales del cliente
  const [cliNombre, setCliNombre] = React.useState(cliente.nombre);
  const [cliComercial, setCliComercial] = React.useState(cliente.nombre_comercial ?? "");
  const [cliNif, setCliNif] = React.useState(cliente.nif ?? "");
  const [cliEmail, setCliEmail] = React.useState(cliente.email ?? "");
  const [cliTel, setCliTel] = React.useState(cliente.telefono ?? "");
  const [cliTipo, setCliTipo] = React.useState<Enums<"tipo_cliente">>(cliente.tipo);
  const [cliEstado, setCliEstado] = React.useState<Enums<"estado_cliente">>(cliente.estado);
  const [cliSector, setCliSector] = React.useState<SectorCliente | "">(
    (cliente.sector as SectorCliente | null) ?? "",
  );
  const [cliOrigen, setCliOrigen] = React.useState(cliente.origen ?? "");

  const dirFacturacion =
    direcciones.find((d) => d.tipo === "facturacion") ??
    direcciones.find((d) => d.tipo === "ambas") ??
    null;
  const dirEnvio =
    direcciones.find((d) => d.tipo === "entrega") ??
    direcciones.find((d) => d.tipo === "ambas") ??
    null;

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

  // Dirección de facturación
  const [fDir, setFDir] = React.useState(dirFacturacion?.direccion ?? "");
  const [fCp, setFCp] = React.useState(dirFacturacion?.codigo_postal ?? "");
  const [fCiudad, setFCiudad] = React.useState(dirFacturacion?.ciudad ?? "");
  const [fProvincia, setFProvincia] = React.useState(dirFacturacion?.provincia ?? "");
  const [fPais, setFPais] = React.useState(dirFacturacion?.pais ?? "ES");

  // Dirección de envío
  const [eDir, setEDir] = React.useState(dirEnvio?.direccion ?? "");
  const [eCp, setECp] = React.useState(dirEnvio?.codigo_postal ?? "");
  const [eCiudad, setECiudad] = React.useState(dirEnvio?.ciudad ?? "");
  const [eProvincia, setEProvincia] = React.useState(dirEnvio?.provincia ?? "");
  const [ePais, setEPais] = React.useState(dirEnvio?.pais ?? "ES");

  // Nueva nota
  const [notaTexto, setNotaTexto] = React.useState("");

  function handleSaveCliente(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarCliente({
        id: cliente.id,
        nombre: cliNombre,
        nombre_comercial: cliComercial || null,
        nif: cliNif || null,
        email: cliEmail || null,
        telefono: cliTel || null,
        tipo: cliTipo,
        estado: cliEstado,
        sector: cliSector || null,
        origen: cliOrigen || null,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Datos del cliente actualizados");
    });
  }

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

  function handleSaveFacturacion(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarDireccionCliente({
        id: dirFacturacion?.tipo === "facturacion" ? dirFacturacion.id : undefined,
        cliente_id: cliente.id,
        tipo: "facturacion",
        direccion: fDir,
        codigo_postal: fCp || null,
        ciudad: fCiudad || null,
        provincia: fProvincia || null,
        pais: fPais || "ES",
        es_principal: true,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Dirección de facturación guardada");
    });
  }

  function handleSaveEnvio(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarDireccionCliente({
        id: dirEnvio?.tipo === "entrega" ? dirEnvio.id : undefined,
        cliente_id: cliente.id,
        tipo: "entrega",
        direccion: eDir,
        codigo_postal: eCp || null,
        ciudad: eCiudad || null,
        provincia: eProvincia || null,
        pais: ePais || "ES",
        es_principal: true,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Dirección de envío guardada");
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

  function handleDuplicateCliente() {
    startTransition(async () => {
      const res = await duplicarCliente({ id: cliente.id });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(`Cliente duplicado: "${res.data.nombre}"`);
        router.push(`/clientes/${res.data.id}`);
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
            {cliente.sector
              ? `${SECTORES_CLIENTE.find((s) => s.value === cliente.sector)?.label ?? cliente.sector} · `
              : ""}
            {cliente.email || "Sin email"} · {cliente.telefono || "Sin teléfono"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={handleDuplicateCliente}
        >
          <Copy className="mr-1.5 h-3.5 w-3.5" />
          Duplicar cliente
        </Button>
      </div>

      <Tabs defaultValue="resumen" className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          <TabsTrigger value="condiciones">Condiciones fiscales</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
          <TabsTrigger value="notas">Actividad y notas ({notas.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="resumen" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Datos principales</CardTitle>
              <CardDescription>
                Información general, fiscal y de segmentación del cliente.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveCliente} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="det-nombre">Nombre / Razón social *</Label>
                    <Input
                      id="det-nombre"
                      value={cliNombre}
                      onChange={(e) => setCliNombre(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-com">Nombre comercial</Label>
                    <Input
                      id="det-com"
                      value={cliComercial}
                      onChange={(e) => setCliComercial(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-nif">NIF / CIF</Label>
                    <Input
                      id="det-nif"
                      value={cliNif}
                      onChange={(e) => setCliNif(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-email">Email</Label>
                    <Input
                      id="det-email"
                      type="email"
                      value={cliEmail}
                      onChange={(e) => setCliEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-tel">Teléfono</Label>
                    <Input
                      id="det-tel"
                      value={cliTel}
                      onChange={(e) => setCliTel(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tipo</Label>
                    <Select
                      value={cliTipo}
                      onValueChange={(v) => v && setCliTipo(v as Enums<"tipo_cliente">)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="empresa">Empresa</SelectItem>
                        <SelectItem value="particular">Particular</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Estado</Label>
                    <Select
                      value={cliEstado}
                      onValueChange={(v) => v && setCliEstado(v as Enums<"estado_cliente">)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="activo">Activo</SelectItem>
                        <SelectItem value="potencial">Potencial</SelectItem>
                        <SelectItem value="inactivo">Inactivo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Sector</Label>
                    <Select
                      value={cliSector || "none"}
                      onValueChange={(v) =>
                        setCliSector(!v || v === "none" ? "" : (v as SectorCliente))
                      }
                    >
                      <SelectTrigger><SelectValue placeholder="Sin sector" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin especificar</SelectItem>
                        {SECTORES_CLIENTE.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-origen">Origen</Label>
                    <Input
                      id="det-origen"
                      value={cliOrigen}
                      onChange={(e) => setCliOrigen(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={isPending}>
                    {isPending ? "Guardando..." : "Guardar datos principales"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Dirección de facturación</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveFacturacion} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="fact-dir">Dirección *</Label>
                    <Input
                      id="fact-dir"
                      placeholder="Calle, número, piso..."
                      value={fDir}
                      onChange={(e) => setFDir(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="fact-cp">Código postal</Label>
                      <Input
                        id="fact-cp"
                        placeholder="28001"
                        className="tabular-nums"
                        value={fCp}
                        onChange={(e) => setFCp(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fact-ciudad">Ciudad</Label>
                      <Input
                        id="fact-ciudad"
                        placeholder="Madrid"
                        value={fCiudad}
                        onChange={(e) => setFCiudad(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Provincia</Label>
                      <Select
                        value={fProvincia || "none"}
                        onValueChange={(v) =>
                          setFProvincia(!v || v === "none" ? "" : v)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Provincia (España)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Sin provincia</SelectItem>
                          {PROVINCIAS_ESPANA.map((prov) => (
                            <SelectItem key={prov} value={prov}>
                              {prov}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fact-pais">País (ISO 2)</Label>
                      <Input
                        id="fact-pais"
                        maxLength={2}
                        placeholder="ES"
                        value={fPais}
                        onChange={(e) => setFPais(e.target.value.toUpperCase())}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <Button type="submit" size="sm" disabled={isPending}>
                      {isPending ? "Guardando..." : "Guardar facturación"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Dirección de envío</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveEnvio} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="env-dir">Dirección *</Label>
                    <Input
                      id="env-dir"
                      placeholder="Calle, número, piso..."
                      value={eDir}
                      onChange={(e) => setEDir(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="env-cp">Código postal</Label>
                      <Input
                        id="env-cp"
                        placeholder="28001"
                        className="tabular-nums"
                        value={eCp}
                        onChange={(e) => setECp(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="env-ciudad">Ciudad</Label>
                      <Input
                        id="env-ciudad"
                        placeholder="Madrid"
                        value={eCiudad}
                        onChange={(e) => setECiudad(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Provincia</Label>
                      <Select
                        value={eProvincia || "none"}
                        onValueChange={(v) =>
                          setEProvincia(!v || v === "none" ? "" : v)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Provincia (España)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Sin provincia</SelectItem>
                          {PROVINCIAS_ESPANA.map((prov) => (
                            <SelectItem key={prov} value={prov}>
                              {prov}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="env-pais">País (ISO 2)</Label>
                      <Input
                        id="env-pais"
                        maxLength={2}
                        placeholder="ES"
                        value={ePais}
                        onChange={(e) => setEPais(e.target.value.toUpperCase())}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <Button type="submit" size="sm" disabled={isPending}>
                      {isPending ? "Guardando..." : "Guardar envío"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Contactos {contactos.length > 0 ? `(${contactos.length})` : ""}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {contactos.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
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
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Sin personas de contacto registradas.
                </p>
              )}
              <form onSubmit={handleAddContacto} className="space-y-3 border-t pt-4">
                <p className="text-xs font-medium text-muted-foreground">Añadir contacto</p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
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
                <div className="flex justify-end">
                  <Button size="sm" type="submit" disabled={isPending}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir contacto
                  </Button>
                </div>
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
