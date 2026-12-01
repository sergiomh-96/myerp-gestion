"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/types/database.types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/layout/status-badge";
import { ArticuloCombobox } from "@/components/forms/articulo-combobox";
import { PROVINCIAS_ESPANA } from "@/lib/constants/spain";
import { formatCurrency } from "@/lib/math/money";
import { TIPOS_PAGO_PROVEEDOR } from "@/modules/compras/schemas/compras";
import {
  crearProveedor,
  duplicarProveedor,
  eliminarContactoProveedor,
  guardarArticulosProveedor,
  guardarContactoProveedor,
} from "@/modules/compras/actions/compras";

type RegimenFiscal =
  | "iva_general"
  | "recargo_equivalencia"
  | "exento"
  | "intracomunitario"
  | "exportacion";

interface ProveedorDetalleViewProps {
  proveedor: Tables<"proveedores">;
  contactos: Tables<"proveedores_contactos">[];
  pedidos: Tables<"pedidos_compra">[];
  articulosProveedor: Tables<"articulos_proveedores">[];
  articulosDisponibles: { id: string; referencia: string; nombre: string }[];
  puedeVerCostes: boolean;
}

interface EditableArtProvRow {
  key: string;
  id?: string;
  articulo_id: string;
  referencia_proveedor: string;
  coste: string;
  coste_envio: string;
  enlace: string;
  observaciones: string;
}

const MIN_ART_ROWS = 5;

function buildInitialArtRows(
  filas: Tables<"articulos_proveedores">[],
): EditableArtProvRow[] {
  const rows: EditableArtProvRow[] = filas.map((f, idx) => ({
    key: `ap-${f.id}-${idx}`,
    id: f.id,
    articulo_id: f.articulo_id,
    referencia_proveedor: f.referencia_proveedor ?? "",
    coste: String(f.coste),
    coste_envio: String(f.coste_envio ?? 0),
    enlace: f.enlace ?? "",
    observaciones: f.observaciones ?? "",
  }));
  while (rows.length < MIN_ART_ROWS) {
    rows.push({
      key: `ap-empty-${rows.length}`,
      articulo_id: "",
      referencia_proveedor: "",
      coste: "0",
      coste_envio: "0",
      enlace: "",
      observaciones: "",
    });
  }
  return rows;
}

function normalizeWebUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function ProveedorDetalleView({
  proveedor,
  contactos,
  pedidos,
  articulosProveedor,
  articulosDisponibles,
  puedeVerCostes,
}: ProveedorDetalleViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // Datos principales
  const [nombre, setNombre] = React.useState(proveedor.nombre);
  const [nif, setNif] = React.useState(proveedor.nif ?? "");
  const [email, setEmail] = React.useState(proveedor.email ?? "");
  const [telefono, setTelefono] = React.useState(proveedor.telefono ?? "");
  const [web, setWeb] = React.useState(proveedor.web ?? "");
  const [plazo, setPlazo] = React.useState(
    proveedor.plazo_entrega_dias != null ? String(proveedor.plazo_entrega_dias) : "",
  );
  const [activo, setActivo] = React.useState(proveedor.activo);
  const [notas, setNotas] = React.useState(proveedor.notas ?? "");

  // Dirección
  const [direccion, setDireccion] = React.useState(proveedor.direccion ?? "");
  const [cp, setCp] = React.useState(proveedor.codigo_postal ?? "");
  const [ciudad, setCiudad] = React.useState(proveedor.ciudad ?? "");
  const [provincia, setProvincia] = React.useState(proveedor.provincia ?? "");
  const [pais, setPais] = React.useState(proveedor.pais || "ES");

  // Condiciones fiscales y tipos de pago
  const [regimen, setRegimen] = React.useState<RegimenFiscal>(
    (proveedor.regimen_fiscal as RegimenFiscal) || "iva_general",
  );
  const [descuento, setDescuento] = React.useState(String(proveedor.descuento_pct ?? 0));
  const [aplicaIrpf, setAplicaIrpf] = React.useState(proveedor.aplica_irpf ?? false);
  const [irpfPct, setIrpfPct] = React.useState(String(proveedor.irpf_pct ?? 15));
  const [iban, setIban] = React.useState(proveedor.iban ?? "");
  const [tiposPago, setTiposPago] = React.useState<string[]>(
    proveedor.tipos_pago_aceptados ?? [],
  );

  // Nuevo contacto
  const [cNombre, setCNombre] = React.useState("");
  const [cCargo, setCCargo] = React.useState("");
  const [cEmail, setCEmail] = React.useState("");
  const [cTel, setCTel] = React.useState("");

  // Artículos del proveedor (mínimo 5 filas vacías por defecto)
  const artSyncKey = `${proveedor.id}:${articulosProveedor.map((a) => `${a.id}-${a.articulo_id}-${a.coste}-${a.coste_envio}`).join(",")}`;
  const [prevArtSyncKey, setPrevArtSyncKey] = React.useState(artSyncKey);
  const [artRows, setArtRows] = React.useState<EditableArtProvRow[]>(() =>
    buildInitialArtRows(articulosProveedor),
  );
  const rowSeqRef = React.useRef(100);
  if (artSyncKey !== prevArtSyncKey) {
    setPrevArtSyncKey(artSyncKey);
    setArtRows(buildInitialArtRows(articulosProveedor));
  }
  const artMap = new Map(articulosDisponibles.map((a) => [a.id, a]));

  function handleAddArtRow() {
    rowSeqRef.current += 1;
    setArtRows((prev) => [
      ...prev,
      {
        key: `ap-extra-${rowSeqRef.current}`,
        articulo_id: "",
        referencia_proveedor: "",
        coste: "0",
        coste_envio: "0",
        enlace: "",
        observaciones: "",
      },
    ]);
  }

  function handleUpdateArtRow(key: string, patch: Partial<EditableArtProvRow>) {
    setArtRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );
  }

  function handleClearOrRemoveArtRow(key: string) {
    setArtRows((prev) => {
      if (prev.length > MIN_ART_ROWS) {
        return prev.filter((r) => r.key !== key);
      }
      return prev.map((r) =>
        r.key === key
          ? {
              key: r.key,
              articulo_id: "",
              referencia_proveedor: "",
              coste: "0",
              coste_envio: "0",
              enlace: "",
              observaciones: "",
            }
          : r,
      );
    });
  }

  function handleGuardarArticulos() {
    const filasValidas = artRows
      .filter((r) => Boolean(r.articulo_id))
      .map((r) => ({
        id: r.id,
        articulo_id: r.articulo_id,
        referencia_proveedor: r.referencia_proveedor || null,
        coste: Number(r.coste || 0),
        coste_envio: Number(r.coste_envio || 0),
        enlace: r.enlace || null,
        observaciones: r.observaciones || null,
      }));

    startTransition(async () => {
      const res = await guardarArticulosProveedor({
        proveedor_id: proveedor.id,
        filas: filasValidas,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Artículos del proveedor guardados");
    });
  }

  function toggleTipoPago(valor: string, checked: boolean) {
    setTiposPago((prev) =>
      checked
        ? Array.from(new Set([...prev, valor]))
        : prev.filter((item) => item !== valor),
    );
  }

  function persistProveedor(successMsg: string) {
    startTransition(async () => {
      const res = await crearProveedor({
        id: proveedor.id,
        nombre,
        nif: nif || null,
        email: email || null,
        telefono: telefono || null,
        direccion: direccion || null,
        codigo_postal: cp || null,
        ciudad: ciudad || null,
        provincia: provincia || null,
        pais: pais || "ES",
        web: web || null,
        plazo_entrega_dias: plazo.trim() !== "" ? Number(plazo) : null,
        regimen_fiscal: regimen,
        descuento_pct: Number(descuento || 0),
        aplica_irpf: aplicaIrpf,
        irpf_pct: aplicaIrpf ? Number(irpfPct || 0) : 0,
        iban: iban || null,
        tipos_pago_aceptados: tiposPago,
        activo,
        notas: notas || null,
      });
      if (!res.success) toast.error(res.error);
      else toast.success(successMsg);
    });
  }

  function handleSaveDatos(e: React.FormEvent) {
    e.preventDefault();
    persistProveedor("Datos del proveedor actualizados");
  }

  function handleSaveDireccion(e: React.FormEvent) {
    e.preventDefault();
    persistProveedor("Dirección del proveedor guardada");
  }

  function handleSaveCondiciones(e: React.FormEvent) {
    e.preventDefault();
    persistProveedor("Condiciones fiscales y de pago guardadas");
  }

  function handleAddContacto(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarContactoProveedor({
        proveedor_id: proveedor.id,
        nombre: cNombre,
        cargo: cCargo || null,
        email: cEmail || null,
        telefono: cTel || null,
        es_principal: contactos.length === 0,
      });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Persona de contacto añadida");
        setCNombre("");
        setCCargo("");
        setCEmail("");
        setCTel("");
      }
    });
  }

  function handleDeleteContacto(contactoId: string) {
    startTransition(async () => {
      const res = await eliminarContactoProveedor({
        id: contactoId,
        proveedor_id: proveedor.id,
      });
      if (!res.success) toast.error(res.error);
      else toast.success("Contacto eliminado");
    });
  }

  function handleDuplicate() {
    startTransition(async () => {
      const res = await duplicarProveedor({ id: proveedor.id });
      if (!res.success) toast.error(res.error);
      else {
        toast.success(`Proveedor duplicado: "${res.data.nombre}"`);
        router.push(`/compras/proveedores/${res.data.id}`);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/compras/proveedores"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a proveedores
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{proveedor.nombre}</h1>
            <StatusBadge
              status={proveedor.activo ? "activo" : "inactivo"}
              label={proveedor.activo ? "Activo" : "Inactivo"}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {proveedor.nif ? `NIF: ${proveedor.nif} · ` : ""}
            {proveedor.email || "Sin email"} · {proveedor.telefono || "Sin teléfono"}
            {proveedor.web ? (
              <>
                {" · "}
                <a
                  href={normalizeWebUrl(proveedor.web)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  {proveedor.web}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </>
            ) : null}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={handleDuplicate}
        >
          <Copy className="mr-1.5 h-3.5 w-3.5" />
          Duplicar proveedor
        </Button>
      </div>

      <Tabs defaultValue="resumen" className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          <TabsTrigger value="condiciones">Condiciones fiscales y pago</TabsTrigger>
          <TabsTrigger value="articulos">
            Artículos ({articulosProveedor.length})
          </TabsTrigger>
          <TabsTrigger value="pedidos">Pedidos ({pedidos.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="resumen" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Datos principales</CardTitle>
              <CardDescription>
                Información general, contacto y estado del proveedor.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveDatos} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-nombre">Nombre / Razón social *</Label>
                    <Input
                      id="pd-nombre"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-nif">NIF / CIF</Label>
                    <Input
                      id="pd-nif"
                      value={nif}
                      onChange={(e) => setNif(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-email">Email</Label>
                    <Input
                      id="pd-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-tel">Teléfono</Label>
                    <Input
                      id="pd-tel"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-web">Enlace Web</Label>
                    <Input
                      id="pd-web"
                      placeholder="https://proveedor.com"
                      value={web}
                      onChange={(e) => setWeb(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-plazo">Plazo de entrega (días)</Label>
                    <Input
                      id="pd-plazo"
                      type="number"
                      min={0}
                      className="tabular-nums"
                      value={plazo}
                      onChange={(e) => setPlazo(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-notas">Notas internas</Label>
                    <Textarea
                      id="pd-notas"
                      rows={2}
                      value={notas}
                      onChange={(e) => setNotas(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center justify-between self-end rounded-md border p-3">
                    <Label htmlFor="pd-activo">Proveedor activo</Label>
                    <Switch
                      id="pd-activo"
                      checked={activo}
                      onCheckedChange={setActivo}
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

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Dirección</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveDireccion} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pd-dir">Dirección</Label>
                  <Input
                    id="pd-dir"
                    placeholder="Calle, número, polígono, nave..."
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-cp">Código postal</Label>
                    <Input
                      id="pd-cp"
                      placeholder="28001"
                      className="tabular-nums"
                      value={cp}
                      onChange={(e) => setCp(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pd-ciudad">Ciudad</Label>
                    <Input
                      id="pd-ciudad"
                      placeholder="Madrid"
                      value={ciudad}
                      onChange={(e) => setCiudad(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Provincia</Label>
                    <Select
                      value={provincia || "none"}
                      onValueChange={(v) =>
                        setProvincia(!v || v === "none" ? "" : v)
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
                    <Label htmlFor="pd-pais">País (ISO 2)</Label>
                    <Input
                      id="pd-pais"
                      maxLength={2}
                      placeholder="ES"
                      value={pais}
                      onChange={(e) => setPais(e.target.value.toUpperCase())}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button type="submit" size="sm" disabled={isPending}>
                    {isPending ? "Guardando..." : "Guardar dirección"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Personas de contacto {contactos.length > 0 ? `(${contactos.length})` : ""}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {contactos.length > 0 ? (
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nombre</TableHead>
                        <TableHead>Cargo</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Teléfono</TableHead>
                        <TableHead className="w-12 text-right" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {contactos.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium">{c.nombre}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {c.cargo || "—"}
                          </TableCell>
                          <TableCell>{c.email || "—"}</TableCell>
                          <TableCell className="tabular-nums">
                            {c.telefono || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="Eliminar contacto"
                              disabled={isPending}
                              onClick={() => handleDeleteContacto(c.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Sin personas de contacto registradas.
                </p>
              )}

              <form onSubmit={handleAddContacto} className="space-y-3 border-t pt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  Añadir persona de contacto
                </p>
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
              <CardTitle className="text-base">
                Condiciones fiscales y tipos de pago aceptados
              </CardTitle>
              <CardDescription>
                Régimen fiscal, descuentos, retención IRPF, IBAN y medios de pago aceptados por este proveedor.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveCondiciones} className="space-y-5">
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
                        <SelectItem value="exportacion">Importación / Extracomunitario</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pc-dto">Descuento general (%)</Label>
                    <Input
                      id="pc-dto"
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      className="tabular-nums"
                      value={descuento}
                      onChange={(e) => setDescuento(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pc-iban">IBAN del proveedor</Label>
                    <Input
                      id="pc-iban"
                      value={iban}
                      onChange={(e) => setIban(e.target.value)}
                      placeholder="ES91 2100 ..."
                    />
                  </div>

                  <div className="flex items-center justify-between self-end rounded-md border p-3">
                    <Label htmlFor="pc-irpf">Aplicar retención IRPF</Label>
                    <Switch
                      id="pc-irpf"
                      checked={aplicaIrpf}
                      onCheckedChange={setAplicaIrpf}
                    />
                  </div>
                </div>

                {aplicaIrpf ? (
                  <div className="max-w-xs space-y-2">
                    <Label htmlFor="pc-irpf-pct">Porcentaje IRPF (%)</Label>
                    <Input
                      id="pc-irpf-pct"
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      className="tabular-nums"
                      value={irpfPct}
                      onChange={(e) => setIrpfPct(e.target.value)}
                    />
                  </div>
                ) : null}

                <div className="space-y-2.5 border-t pt-4">
                  <Label>Tipos de pago aceptados</Label>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {TIPOS_PAGO_PROVEEDOR.map((tp) => {
                      const checked = tiposPago.includes(tp.value);
                      return (
                        <label
                          key={tp.value}
                          className="flex cursor-pointer items-center gap-2.5 rounded-md border p-2.5 text-sm hover:bg-muted/40"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(v) =>
                              toggleTipoPago(tp.value, Boolean(v))
                            }
                          />
                          <span>{tp.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={isPending}>
                    {isPending ? "Guardando..." : "Guardar condiciones"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="articulos">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Artículos del proveedor</CardTitle>
                <CardDescription>
                  Listado editable de artículos suministrados por este proveedor, con sus referencias, precios y enlaces.
                </CardDescription>
              </div>
              {puedeVerCostes ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddArtRow}
                    disabled={isPending}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir fila
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleGuardarArticulos}
                    disabled={isPending}
                  >
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    {isPending ? "Guardando..." : "Guardar artículos"}
                  </Button>
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              {!puedeVerCostes ? (
                <p className="text-sm text-muted-foreground">
                  No tienes permiso para ver costes y artículos de proveedor.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-44">Referencia</TableHead>
                        <TableHead className="min-w-48">Descripción</TableHead>
                        <TableHead className="w-36">Ref. proveedor</TableHead>
                        <TableHead className="w-28 text-right">Precio ud</TableHead>
                        <TableHead className="w-28 text-right">Coste envío</TableHead>
                        <TableHead className="min-w-44">Enlace</TableHead>
                        <TableHead className="min-w-44">Observaciones</TableHead>
                        <TableHead className="w-10" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {artRows.map((row) => {
                        const art = row.articulo_id
                          ? artMap.get(row.articulo_id)
                          : undefined;
                        const hasArt = Boolean(row.articulo_id);

                        return (
                          <TableRow key={row.key}>
                            <TableCell className="py-1.5">
                              <ArticuloCombobox
                                value={row.articulo_id}
                                options={articulosDisponibles}
                                onChange={(v) =>
                                  handleUpdateArtRow(row.key, {
                                    articulo_id: v,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5 text-sm">
                              {art ? (
                                <Link
                                  href={`/catalogo/${art.id}`}
                                  className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary hover:underline"
                                >
                                  <span>{art.nombre}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                                </Link>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="py-1.5">
                              <Input
                                className="h-8 font-mono text-xs"
                                placeholder="Ref. proveedor"
                                disabled={!hasArt}
                                value={hasArt ? row.referencia_proveedor : ""}
                                onChange={(e) =>
                                  handleUpdateArtRow(row.key, {
                                    referencia_proveedor: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5 text-right">
                              <Input
                                type="number"
                                step="0.0001"
                                min="0"
                                disabled={!hasArt}
                                className="h-8 text-right text-xs tabular-nums"
                                placeholder="—"
                                value={hasArt ? row.coste : ""}
                                onChange={(e) =>
                                  handleUpdateArtRow(row.key, {
                                    coste: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5 text-right">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                disabled={!hasArt}
                                className="h-8 text-right text-xs tabular-nums"
                                placeholder="—"
                                value={hasArt ? row.coste_envio : ""}
                                onChange={(e) =>
                                  handleUpdateArtRow(row.key, {
                                    coste_envio: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5">
                              <div className="flex items-center gap-1">
                                <Input
                                  type="url"
                                  className="h-8 text-xs"
                                  placeholder="https://..."
                                  disabled={!hasArt}
                                  value={hasArt ? row.enlace : ""}
                                  onChange={(e) =>
                                    handleUpdateArtRow(row.key, {
                                      enlace: e.target.value,
                                    })
                                  }
                                />
                                {hasArt && row.enlace.trim() ? (
                                  <a
                                    href={normalizeWebUrl(row.enlace)}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Abrir enlace"
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent hover:text-foreground"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell className="py-1.5">
                              <Input
                                className="h-8 text-xs"
                                placeholder="Notas, plazo, MOQ..."
                                disabled={!hasArt}
                                value={hasArt ? row.observaciones : ""}
                                onChange={(e) =>
                                  handleUpdateArtRow(row.key, {
                                    observaciones: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell className="py-1.5 text-right">
                              {hasArt || artRows.length > MIN_ART_ROWS ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  title={
                                    artRows.length > MIN_ART_ROWS
                                      ? "Eliminar fila"
                                      : "Vaciar fila"
                                  }
                                  onClick={() => handleClearOrRemoveArtRow(row.key)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-rose-600" />
                                </Button>
                              ) : null}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pedidos">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pedidos de compra</CardTitle>
            </CardHeader>
            <CardContent>
              {pedidos.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Este proveedor todavía no tiene pedidos de compra registrados.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Código</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pedidos.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs font-medium">
                          {p.codigo}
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
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
