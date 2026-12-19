"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Plus,
  RefreshCw,
  Sheet,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { Tables, Enums } from "@/types/database.types";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import {
  PROVINCIAS_ESPANA,
  SECTORES_CLIENTE,
  type SectorCliente,
} from "@/lib/constants/spain";
import { DataTable } from "@/components/data-table/data-table";
import { FormSheet, MoreOptionsSection } from "@/components/forms/form-sheet";
import { StatusBadge, type StatusVariant } from "@/components/layout/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  actualizarEstadoLead,
  convertirLeadACliente,
  eliminarLead,
  generarTokenWebhookLeads,
  guardarLead,
  importarLeadsCsv,
} from "@/modules/clientes/actions/leads";
import {
  formatPlatformLabel,
  inferEmpresaFromDatosExtra,
  inferSectorFromDatosExtra,
  type EstadoLead,
} from "@/modules/clientes/schemas/leads";

type Lead = Tables<"leads">;
type TipoCliente = Enums<"tipo_cliente">;
type EstadoCliente = Enums<"estado_cliente">;

interface LeadsViewProps {
  organizacionId: string;
  items: Lead[];
  total: number;
  page: number;
  pageSize: number;
  platforms: string[];
  webhookUrl: string;
  initialWebhookToken: string | null;
  puedeCrear: boolean;
  puedeEditar: boolean;
  puedeBorrar: boolean;
}

const ESTADO_LABELS: Record<EstadoLead, string> = {
  nuevo: "Nuevo",
  contactado: "Contactado",
  cualificado: "Cualificado",
  convertido: "Convertido",
  descartado: "Descartado",
};

const ESTADO_STATUS_BADGE: Record<EstadoLead, StatusVariant> = {
  nuevo: "emitida",
  contactado: "parcial",
  cualificado: "rectificada",
  convertido: "activo",
  descartado: "inactivo",
};

function buildAppsScriptSnippet(webhookUrl: string, token: string | null): string {
  const safeToken = token || "PEGA_AQUI_TU_TOKEN";
  return `const ERP_WEBHOOK_URL = "${webhookUrl}";
const ERP_WEBHOOK_TOKEN = "${safeToken}";
const SHEET_NAME = ""; // Déjalo vacío para usar la primera hoja, o pon el nombre exacto de la pestaña

function getTargetSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
}

function rowToObject_(headers, row) {
  const obj = {};
  for (let i = 0; i < headers.length; i++) {
    const key = String(headers[i] || "").trim();
    if (!key) continue;
    const val = row[i];
    obj[key] = val instanceof Date ? val.toISOString() : val;
  }
  return obj;
}

function sendLeads_(leadsArray) {
  if (!leadsArray.length) return;
  const response = UrlFetchApp.fetch(ERP_WEBHOOK_URL, {
    method: "post",
    contentType: "application/json",
    headers: { "X-Webhook-Token": ERP_WEBHOOK_TOKEN },
    payload: JSON.stringify({ leads: leadsArray }),
    muteHttpExceptions: true,
  });
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error("Error webhook ERP (" + code + "): " + response.getContentText());
  }
  Logger.log("Sincronización ERP OK: " + response.getContentText());
}

/**
 * Sincroniza las filas nuevas desde la última fila enviada.
 * Configura un activador instalable "Al cambiar" (onChange) apuntando a esta función.
 */
function syncNewLeads() {
  const sheet = getTargetSheet_();
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  const props = PropertiesService.getScriptProperties();
  const lastSynced = Number(props.getProperty("LAST_SYNCED_ROW") || "1");
  const startRow = Math.max(2, lastSynced + 1);
  if (startRow > lastRow) return;

  const numCols = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, numCols).getValues()[0];
  const rows = sheet.getRange(startRow, 1, lastRow - startRow + 1, numCols).getValues();

  const leads = rows
    .map((r) => rowToObject_(headers, r))
    .filter((o) => o.email || o.phone_number || o.first_name);

  if (leads.length > 0) {
    sendLeads_(leads);
  }
  props.setProperty("LAST_SYNCED_ROW", String(lastRow));
}

/**
 * Ejecútala manualmente 1 vez para enviar todo el histórico actual del Sheet.
 * El ERP deduplica automáticamente por id/email/teléfono.
 */
function syncAllLeadsNow() {
  const sheet = getTargetSheet_();
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  const numCols = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, numCols).getValues()[0];
  const rows = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();

  const leads = rows
    .map((r) => rowToObject_(headers, r))
    .filter((o) => o.email || o.phone_number || o.first_name);

  // Enviar en bloques de 50 filas
  for (let i = 0; i < leads.length; i += 50) {
    sendLeads_(leads.slice(i, i + 50));
  }
  PropertiesService.getScriptProperties().setProperty("LAST_SYNCED_ROW", String(lastRow));
}`;
}

function buildLeadNotes(lead: Lead): string {
  const parts: string[] = [];
  if (lead.platform || lead.campaign_name) {
    parts.push(
      `Origen lead: ${formatPlatformLabel(lead.platform)}${
        lead.campaign_name ? ` · Campaña: ${lead.campaign_name}` : ""
      }${lead.adset_name ? ` · Conjunto: ${lead.adset_name}` : ""}${
        lead.ad_name ? ` · Anuncio: ${lead.ad_name}` : ""
      }`,
    );
  }
  if (lead.datos_extra && typeof lead.datos_extra === "object" && !Array.isArray(lead.datos_extra)) {
    for (const [k, v] of Object.entries(lead.datos_extra as Record<string, unknown>)) {
      if (v != null && String(v).trim()) {
        parts.push(`${k}: ${String(v).replace(/_/g, " ")}`);
      }
    }
  }
  if (lead.notas?.trim()) {
    parts.push(lead.notas.trim());
  }
  return parts.join("\n");
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getPlatformBadgeClass(platform: string | null | undefined): string {
  const key = (platform ?? "").trim().toLowerCase();
  if (key === "fb" || key === "facebook") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  if (key === "ig" || key === "instagram") {
    return "border-pink-200 bg-pink-50 text-pink-700";
  }
  if (key === "tiktok" || key === "tt") {
    return "border-zinc-300 bg-zinc-100 text-zinc-900";
  }
  if (key === "google" || key === "google_ads") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-border bg-muted text-muted-foreground";
}

export function LeadsView({
  organizacionId,
  items,
  total,
  page,
  pageSize,
  platforms,
  webhookUrl,
  initialWebhookToken,
  puedeCrear,
  puedeEditar,
  puedeBorrar,
}: LeadsViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const estadoFiltro = searchParams.get("estado") ?? "all";
  const platformFiltro = searchParams.get("platform") ?? "all";

  const [isPending, startTransition] = React.useTransition();
  const [openNew, setOpenNew] = React.useState(false);
  const [openCsv, setOpenCsv] = React.useState(false);
  const [openSheets, setOpenSheets] = React.useState(false);
  const [converting, setConverting] = React.useState<Lead | null>(null);
  const [deleting, setDeleting] = React.useState<Lead | null>(null);
  const [webhookToken, setWebhookToken] = React.useState<string | null>(initialWebhookToken);
  const [copiedField, setCopiedField] = React.useState<string | null>(null);

  // Suscripción Supabase Realtime para refrescar automáticamente cuando entra un lead nuevo
  React.useEffect(() => {
    const supabase = createBrowserSupabase();
    const channel = supabase
      .channel(`leads-org-${organizacionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "leads",
          filter: `organizacion_id=eq.${organizacionId}`,
        },
        (payload) => {
          const rec = payload.new as Partial<Lead> | undefined;
          const nombre = [rec?.first_name, rec?.last_name].filter(Boolean).join(" ");
          toast.info(
            nombre ? `Nuevo lead recibido: ${nombre}` : "Nuevo lead recibido",
          );
          router.refresh();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "leads",
          filter: `organizacion_id=eq.${organizacionId}`,
        },
        () => {
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [organizacionId, router]);

  // Filtros en URL
  function updateFilter(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value || value === "all") {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.set("page", "1");
    router.replace(`${pathname}?${params.toString()}`);
  }

  // Estado del formulario "Nuevo lead"
  const [newFirstName, setNewFirstName] = React.useState("");
  const [newLastName, setNewLastName] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newPhone, setNewPhone] = React.useState("");
  const [newCity, setNewCity] = React.useState("");
  const [newCountry, setNewCountry] = React.useState("ES");
  const [newPostCode, setNewPostCode] = React.useState("");
  const [newPlatform, setNewPlatform] = React.useState("fb");
  const [newCampaign, setNewCampaign] = React.useState("");
  const [newAdset, setNewAdset] = React.useState("");
  const [newAd, setNewAd] = React.useState("");

  // Estado del formulario "Importar CSV"
  const [csvText, setCsvText] = React.useState("");

  // Estado del formulario "Convertir a cliente"
  const [cliNombre, setCliNombre] = React.useState("");
  const [cliNombreComercial, setCliNombreComercial] = React.useState("");
  const [cliNif, setCliNif] = React.useState("");
  const [cliTipo, setCliTipo] = React.useState<TipoCliente>("empresa");
  const [cliEstado, setCliEstado] = React.useState<EstadoCliente>("activo");
  const [cliEmail, setCliEmail] = React.useState("");
  const [cliTelefono, setCliTelefono] = React.useState("");
  const [cliWeb, setCliWeb] = React.useState("");
  const [cliOrigen, setCliOrigen] = React.useState("");
  const [cliSector, setCliSector] = React.useState<SectorCliente | "">("");
  const [cliDireccion, setCliDireccion] = React.useState("");
  const [cliCp, setCliCp] = React.useState("");
  const [cliCiudad, setCliCiudad] = React.useState("");
  const [cliProvincia, setCliProvincia] = React.useState("");
  const [cliPais, setCliPais] = React.useState("ES");
  const [cliNotas, setCliNotas] = React.useState("");

  function openConvertSheet(lead: Lead) {
    const fullName = [lead.first_name, lead.last_name].filter(Boolean).join(" ").trim();
    const datosExtra =
      lead.datos_extra && typeof lead.datos_extra === "object" && !Array.isArray(lead.datos_extra)
        ? (lead.datos_extra as Record<string, unknown>)
        : null;
    const inferredSector = inferSectorFromDatosExtra(datosExtra);
    const inferredEmpresa = inferEmpresaFromDatosExtra(datosExtra, lead.city);

    setCliNombre(fullName || lead.email || "");
    setCliNombreComercial(inferredEmpresa);
    setCliNif("");
    setCliTipo(inferredSector === "particular" ? "particular" : "empresa");
    setCliEstado("activo");
    setCliEmail(lead.email ?? "");
    setCliTelefono(lead.phone_number ?? "");
    setCliWeb("");
    setCliOrigen(
      [formatPlatformLabel(lead.platform), lead.campaign_name]
        .filter((v) => v && v !== "—")
        .join(" - "),
    );
    setCliSector(inferredSector);
    setCliDireccion("");
    setCliCp(lead.post_code ?? "");
    setCliCiudad(lead.city ?? "");
    setCliProvincia("");
    setCliPais((lead.country ?? "ES").toUpperCase().slice(0, 2));
    setCliNotas(buildLeadNotes(lead));
    setConverting(lead);
  }

  function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await guardarLead({
        first_name: newFirstName || null,
        last_name: newLastName || null,
        email: newEmail || null,
        phone_number: newPhone || null,
        city: newCity || null,
        country: newCountry || null,
        post_code: newPostCode || null,
        platform: newPlatform || null,
        campaign_name: newCampaign || null,
        adset_name: newAdset || null,
        ad_name: newAd || null,
        estado: "nuevo",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Lead creado");
      setOpenNew(false);
      setNewFirstName("");
      setNewLastName("");
      setNewEmail("");
      setNewPhone("");
      setNewCity("");
      setNewPostCode("");
      setNewCampaign("");
      setNewAdset("");
      setNewAd("");
    });
  }

  function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await importarLeadsCsv({ csvText });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      const { importados, duplicados, errores } = res.data;
      const summary = `Importados ${importados} leads${
        duplicados > 0 ? ` (${duplicados} ya existentes omitidos)` : ""
      }${errores.length > 0 ? ` · ${errores.length} con error` : ""}`;
      if (errores.length > 0) toast.warning(summary);
      else toast.success(summary);
      setOpenCsv(false);
      setCsvText("");
    });
  }

  function handleConvertSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!converting) return;
    startTransition(async () => {
      const res = await convertirLeadACliente({
        lead_id: converting.id,
        nombre: cliNombre,
        nombre_comercial: cliNombreComercial || null,
        nif: cliNif || null,
        tipo: cliTipo,
        estado: cliEstado,
        email: cliEmail || null,
        telefono: cliTelefono || null,
        web: cliWeb || null,
        origen: cliOrigen || null,
        sector: cliSector || null,
        notas: cliNotas || null,
        direccion: cliDireccion || null,
        codigo_postal: cliCp || null,
        ciudad: cliCiudad || null,
        provincia: cliProvincia || null,
        pais: cliPais || "ES",
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Cliente "${res.data.clienteNombre}" creado correctamente`, {
        action: {
          label: "Ver cliente",
          onClick: () => router.push(`/clientes/${res.data.clienteId}`),
        },
      });
      setConverting(null);
    });
  }

  function handleChangeEstado(lead: Lead, estado: EstadoLead) {
    startTransition(async () => {
      const res = await actualizarEstadoLead({ id: lead.id, estado });
      if (!res.success) toast.error(res.error);
      else toast.success(`Estado actualizado a "${ESTADO_LABELS[estado]}"`);
    });
  }

  function handleConfirmDelete() {
    if (!deleting) return;
    startTransition(async () => {
      const res = await eliminarLead({ id: deleting.id });
      if (!res.success) toast.error(res.error);
      else {
        toast.success("Lead eliminado");
        setDeleting(null);
      }
    });
  }

  function handleGenerateToken() {
    startTransition(async () => {
      const res = await generarTokenWebhookLeads({});
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setWebhookToken(res.data.token);
      toast.success("Token de webhook generado y activado");
    });
  }

  async function copyToClipboard(text: string, field: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success("Copiado al portapapeles");
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error("No se pudo copiar al portapapeles");
    }
  }

  const columns: ColumnDef<Lead, unknown>[] = [
    {
      accessorKey: "first_name",
      header: "Nombre",
      cell: ({ row }) => (
        <span className="font-medium text-foreground">
          {row.original.first_name || "—"}
        </span>
      ),
    },
    {
      accessorKey: "last_name",
      header: "Apellidos",
      cell: ({ row }) => row.original.last_name || "—",
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) =>
        row.original.email ? (
          <a
            href={`mailto:${row.original.email}`}
            className="text-sm text-primary hover:underline"
          >
            {row.original.email}
          </a>
        ) : (
          "—"
        ),
    },
    {
      accessorKey: "phone_number",
      header: "Teléfono",
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">
          {row.original.phone_number || "—"}
        </span>
      ),
    },
    {
      accessorKey: "city",
      header: "Ciudad",
      cell: ({ row }) => row.original.city || "—",
    },
    {
      accessorKey: "country",
      header: "País",
      cell: ({ row }) => (
        <span className="font-mono text-xs uppercase">
          {row.original.country || "—"}
        </span>
      ),
    },
    {
      accessorKey: "post_code",
      header: "C.P.",
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.post_code || "—"}
        </span>
      ),
    },
    {
      accessorKey: "platform",
      header: "Plataforma",
      cell: ({ row }) => (
        <Badge
          variant="outline"
          className={getPlatformBadgeClass(row.original.platform)}
        >
          {formatPlatformLabel(row.original.platform)}
        </Badge>
      ),
    },
    {
      accessorKey: "campaign_name",
      header: "Campaña",
      cell: ({ row }) => (
        <span className="max-w-[160px] truncate block" title={row.original.campaign_name ?? ""}>
          {row.original.campaign_name || "—"}
        </span>
      ),
    },
    {
      accessorKey: "adset_name",
      header: "Conjunto anuncios",
      cell: ({ row }) => (
        <span className="max-w-[180px] truncate block" title={row.original.adset_name ?? ""}>
          {row.original.adset_name || "—"}
        </span>
      ),
    },
    {
      accessorKey: "ad_name",
      header: "Anuncio",
      cell: ({ row }) => (
        <span className="max-w-[140px] truncate block" title={row.original.ad_name ?? ""}>
          {row.original.ad_name || "—"}
        </span>
      ),
    },
    {
      accessorKey: "created_time",
      header: "Fecha",
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
          {formatDateTime(row.original.created_time ?? row.original.creado_en)}
        </span>
      ),
    },
    {
      accessorKey: "estado",
      header: "Estado",
      cell: ({ row }) => {
        const lead = row.original;
        if (lead.estado === "convertido" || !puedeEditar) {
          return (
            <StatusBadge
              status={ESTADO_STATUS_BADGE[lead.estado]}
              label={ESTADO_LABELS[lead.estado]}
            />
          );
        }
        return (
          <Select
            value={lead.estado}
            onValueChange={(v) => v && handleChangeEstado(lead, v as EstadoLead)}
            disabled={isPending}
          >
            <SelectTrigger className="h-7 w-[122px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nuevo">Nuevo</SelectItem>
              <SelectItem value="contactado">Contactado</SelectItem>
              <SelectItem value="cualificado">Cualificado</SelectItem>
              <SelectItem value="descartado">Descartado</SelectItem>
            </SelectContent>
          </Select>
        );
      },
    },
    {
      id: "acciones",
      header: "",
      enableHiding: false,
      cell: ({ row }) => {
        const lead = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            {lead.cliente_id ? (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                nativeButton={false}
                render={
                  <Link href={`/clientes/${lead.cliente_id}`} title="Abrir ficha del cliente" />
                }
              >
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                Ver cliente
              </Button>
            ) : puedeCrear ? (
              <Button
                variant="default"
                size="sm"
                className="h-7 text-xs whitespace-nowrap"
                onClick={() => openConvertSheet(lead)}
              >
                <UserPlus className="mr-1 h-3.5 w-3.5" />
                Convertir
              </Button>
            ) : null}
            {puedeBorrar ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                title="Eliminar lead"
                onClick={() => setDeleting(lead)}
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  const appsScriptCode = buildAppsScriptSnippet(webhookUrl, webhookToken);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Leads</h1>
          <p className="text-sm text-muted-foreground">
            Contactos captados en Meta Ads, TikTok y otras plataformas, respaldados en Supabase y sincronizados con Google Sheets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpenSheets(true)}
          >
            <Sheet className="mr-1.5 h-4 w-4 text-emerald-600" />
            Conectar Google Sheets
          </Button>
          {puedeCrear ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setOpenCsv(true)}>
                <Upload className="mr-1.5 h-4 w-4" />
                Importar CSV
              </Button>
              <Button size="sm" onClick={() => setOpenNew(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Nuevo lead
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={items}
        totalCount={total}
        page={page}
        pageSize={pageSize}
        searchPlaceholder="Buscar por nombre, email, teléfono, ciudad o campaña..."
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Select
                value={platformFiltro}
                onValueChange={(v) => updateFilter("platform", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Plataforma" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las plat.</SelectItem>
                  {platforms.map((p) => (
                    <SelectItem key={p} value={p}>
                      {formatPlatformLabel(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-36">
              <Select
                value={estadoFiltro}
                onValueChange={(v) => updateFilter("estado", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los estados</SelectItem>
                  <SelectItem value="nuevo">Nuevo</SelectItem>
                  <SelectItem value="contactado">Contactado</SelectItem>
                  <SelectItem value="cualificado">Cualificado</SelectItem>
                  <SelectItem value="convertido">Convertido</SelectItem>
                  <SelectItem value="descartado">Descartado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        }
        emptyTitle="Sin leads todavía"
        emptyDescription="Conecta tu hoja de Google Sheets o importa un archivo CSV para empezar a gestionar leads."
        emptyAction={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={() => setOpenSheets(true)}>
              Conectar Google Sheets
            </Button>
            {puedeCrear ? (
              <Button onClick={() => setOpenCsv(true)}>Importar CSV</Button>
            ) : null}
          </div>
        }
        renderMobileCard={(lead) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">
                  {[lead.first_name, lead.last_name].filter(Boolean).join(" ") || "Sin nombre"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {lead.email || "Sin email"} · {lead.phone_number || "Sin teléfono"}
                </p>
              </div>
              <Badge variant="outline" className={getPlatformBadgeClass(lead.platform)}>
                {formatPlatformLabel(lead.platform)}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                {[lead.city, lead.post_code, lead.country].filter(Boolean).join(" · ") || "Sin ubicación"}
              </span>
              {lead.campaign_name ? <span>Campaña: {lead.campaign_name}</span> : null}
              <span>{formatDateTime(lead.created_time ?? lead.creado_en)}</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <StatusBadge
                status={ESTADO_STATUS_BADGE[lead.estado]}
                label={ESTADO_LABELS[lead.estado]}
              />
              {lead.cliente_id ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  nativeButton={false}
                  render={<Link href={`/clientes/${lead.cliente_id}`} />}
                >
                  Ver cliente
                </Button>
              ) : puedeCrear ? (
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => openConvertSheet(lead)}
                >
                  <UserPlus className="mr-1 h-3.5 w-3.5" />
                  Convertir a cliente
                </Button>
              ) : null}
            </div>
          </div>
        )}
      />

      {/* Sheet: Convertir Lead a Cliente */}
      <FormSheet
        open={Boolean(converting)}
        onOpenChange={(o) => !o && setConverting(null)}
        title="Convertir lead a cliente"
        description="Hemos autorrellenado los datos disponibles del lead. Revisa y completa el resto antes de crear el cliente."
      >
        <form onSubmit={handleConvertSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="conv-nombre">Nombre o razón social *</Label>
            <Input
              id="conv-nombre"
              value={cliNombre}
              onChange={(e) => setCliNombre(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="conv-nif">NIF / CIF</Label>
              <Input
                id="conv-nif"
                value={cliNif}
                onChange={(e) => setCliNif(e.target.value)}
                placeholder="B12345674"
              />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={cliTipo}
                onValueChange={(v) => v && setCliTipo(v as TipoCliente)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="empresa">Empresa</SelectItem>
                  <SelectItem value="particular">Particular</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="conv-email">Email</Label>
              <Input
                id="conv-email"
                type="email"
                value={cliEmail}
                onChange={(e) => setCliEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="conv-tel">Teléfono</Label>
              <Input
                id="conv-tel"
                value={cliTelefono}
                onChange={(e) => setCliTelefono(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-md border bg-muted/20 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Dirección principal (autorrellenada desde el lead)
            </p>
            <div className="space-y-2">
              <Label htmlFor="conv-dir">Dirección (calle y número)</Label>
              <Input
                id="conv-dir"
                value={cliDireccion}
                onChange={(e) => setCliDireccion(e.target.value)}
                placeholder="C/ Mayor, 12 (opcional)"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="conv-ciudad">Ciudad</Label>
                <Input
                  id="conv-ciudad"
                  value={cliCiudad}
                  onChange={(e) => setCliCiudad(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-cp">Código postal</Label>
                <Input
                  id="conv-cp"
                  value={cliCp}
                  onChange={(e) => setCliCp(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-pais">País (ISO)</Label>
                <Input
                  id="conv-pais"
                  maxLength={2}
                  value={cliPais}
                  onChange={(e) => setCliPais(e.target.value.toUpperCase())}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Provincia</Label>
              <Select
                value={cliProvincia || "none"}
                onValueChange={(v) => setCliProvincia(!v || v === "none" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona provincia" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin especificar</SelectItem>
                  {PROVINCIAS_ESPANA.map((prov) => (
                    <SelectItem key={prov} value={prov}>
                      {prov}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <MoreOptionsSection>
            <div className="space-y-2">
              <Label htmlFor="conv-com">Nombre comercial / Empresa</Label>
              <Input
                id="conv-com"
                value={cliNombreComercial}
                onChange={(e) => setCliNombreComercial(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Sector</Label>
              <Select
                value={cliSector || "none"}
                onValueChange={(v) =>
                  setCliSector(!v || v === "none" ? "" : (v as SectorCliente))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un sector" />
                </SelectTrigger>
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
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Estado del cliente</Label>
                <Select
                  value={cliEstado}
                  onValueChange={(v) => v && setCliEstado(v as EstadoCliente)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="activo">Activo</SelectItem>
                    <SelectItem value="potencial">Potencial</SelectItem>
                    <SelectItem value="inactivo">Inactivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-origen">Origen</Label>
                <Input
                  id="conv-origen"
                  value={cliOrigen}
                  onChange={(e) => setCliOrigen(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="conv-web">Web</Label>
              <Input
                id="conv-web"
                value={cliWeb}
                onChange={(e) => setCliWeb(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="conv-notas">Notas (incluye campaña y respuestas del formulario)</Label>
              <Textarea
                id="conv-notas"
                rows={4}
                value={cliNotas}
                onChange={(e) => setCliNotas(e.target.value)}
              />
            </div>
          </MoreOptionsSection>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConverting(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Convirtiendo..." : "Crear cliente"}
            </Button>
          </div>
        </form>
      </FormSheet>

      {/* Sheet: Nuevo Lead manual */}
      <FormSheet
        open={openNew}
        onOpenChange={setOpenNew}
        title="Nuevo lead"
        description="Registra manualmente un lead comercial."
      >
        <form onSubmit={handleCreateLead} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="lead-fn">Nombre *</Label>
              <Input
                id="lead-fn"
                value={newFirstName}
                onChange={(e) => setNewFirstName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-ln">Apellidos</Label>
              <Input
                id="lead-ln"
                value={newLastName}
                onChange={(e) => setNewLastName(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="lead-email">Email</Label>
              <Input
                id="lead-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-tel">Teléfono</Label>
              <Input
                id="lead-tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+34600000000"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="lead-city">Ciudad</Label>
              <Input
                id="lead-city"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-cp">Código postal</Label>
              <Input
                id="lead-cp"
                value={newPostCode}
                onChange={(e) => setNewPostCode(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-country">País</Label>
              <Input
                id="lead-country"
                maxLength={2}
                value={newCountry}
                onChange={(e) => setNewCountry(e.target.value.toUpperCase())}
              />
            </div>
          </div>
          <MoreOptionsSection>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Plataforma</Label>
                <Select value={newPlatform} onValueChange={(v) => v && setNewPlatform(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fb">Facebook (fb)</SelectItem>
                    <SelectItem value="ig">Instagram (ig)</SelectItem>
                    <SelectItem value="tiktok">TikTok</SelectItem>
                    <SelectItem value="google">Google Ads</SelectItem>
                    <SelectItem value="web">Web</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lead-camp">Campaña</Label>
                <Input
                  id="lead-camp"
                  value={newCampaign}
                  onChange={(e) => setNewCampaign(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="lead-adset">Conjunto de anuncios</Label>
                <Input
                  id="lead-adset"
                  value={newAdset}
                  onChange={(e) => setNewAdset(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lead-ad">Anuncio</Label>
                <Input
                  id="lead-ad"
                  value={newAd}
                  onChange={(e) => setNewAd(e.target.value)}
                />
              </div>
            </div>
          </MoreOptionsSection>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenNew(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar lead"}
            </Button>
          </div>
        </form>
      </FormSheet>

      {/* Sheet: Importar Leads CSV */}
      <FormSheet
        open={openCsv}
        onOpenChange={setOpenCsv}
        title="Importar leads desde CSV"
        description="Compatible directamente con el CSV exportado de Google Sheets / Meta Ads / TikTok. Limpia automáticamente prefijos p: y z: y evita duplicados por id."
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="leads-csv-file">Subir archivo .csv</Label>
            <Input
              id="leads-csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setCsvText(await file.text());
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="leads-csv-raw">O pegar contenido CSV</Label>
            <Textarea
              id="leads-csv-raw"
              rows={9}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="id,created_time,ad_name,adset_name,campaign_name,platform,email,first_name,last_name,phone_number,country,city,post_code"
              className="font-mono text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenCsv(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || !csvText.trim()}>
              {isPending ? "Importando..." : "Importar leads"}
            </Button>
          </div>
        </form>
      </FormSheet>

      {/* Dialog: Configurar Google Sheets + Apps Script */}
      <Dialog open={openSheets} onOpenChange={setOpenSheets}>
        <DialogContent className="flex max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="shrink-0 border-b px-6 py-4 pr-12">
            <DialogTitle>Integración en tiempo real con Google Sheets</DialogTitle>
            <DialogDescription>
              Cada fila nueva que entre en tu hoja de cálculo se enviará automáticamente a Supabase y aparecerá aquí al instante.
            </DialogDescription>
          </DialogHeader>

          <div className="min-w-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-6 py-5 text-sm">
            <div className="min-w-0 space-y-1.5">
              <Label>1. URL del Webhook</Label>
              <div className="flex min-w-0 items-center gap-2">
                <Input
                  readOnly
                  value={webhookUrl}
                  className="min-w-0 flex-1 font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  title="Copiar URL"
                  onClick={() => copyToClipboard(webhookUrl, "url")}
                >
                  {copiedField === "url" ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>2. Token de seguridad (X-Webhook-Token)</Label>
                {puedeCrear ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={handleGenerateToken}
                    disabled={isPending}
                  >
                    {webhookToken ? (
                      <>
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                        Regenerar token
                      </>
                    ) : (
                      <>
                        <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                        Generar token
                      </>
                    )}
                  </Button>
                ) : null}
              </div>
              <div className="flex min-w-0 items-center gap-2">
                <Input
                  readOnly
                  value={webhookToken ?? "Pulsa 'Generar token' para activar la integración"}
                  className="min-w-0 flex-1 font-mono text-xs"
                />
                {webhookToken ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                    title="Copiar token"
                    onClick={() => copyToClipboard(webhookToken, "token")}
                  >
                    {copiedField === "token" ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>3. Código para Google Apps Script</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => copyToClipboard(appsScriptCode, "script")}
                >
                  {copiedField === "script" ? (
                    <>
                      <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      Copiar script
                    </>
                  )}
                </Button>
              </div>
              <div className="w-full min-w-0 max-h-56 overflow-auto rounded-md border bg-muted">
                <pre className="w-max min-w-full p-3 font-mono text-[11px] leading-relaxed">
                  {appsScriptCode}
                </pre>
              </div>
            </div>

            <div className="min-w-0 space-y-1.5 rounded-md border bg-muted/30 p-3.5 text-xs">
              <p className="font-medium text-foreground">Pasos en Google Sheets:</p>
              <ol className="list-decimal space-y-1.5 pl-4 text-muted-foreground">
                <li>
                  Abre tu Google Sheet y ve a <strong>Extensiones → Apps Script</strong>.
                </li>
                <li>
                  Pega el código anterior, guarda y ejecuta una vez{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                    syncAllLeadsNow
                  </code>{" "}
                  para importar el histórico actual.
                </li>
                <li>
                  En el menú izquierdo de Apps Script ve a{" "}
                  <strong>Activadores (reloj) → Añadir activador</strong>: función{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                    syncNewLeads
                  </code>
                  , origen <strong>De la hoja de cálculo</strong>, evento{" "}
                  <strong>Al cambiar</strong> (esto detecta filas añadidas por Meta Ads, Zapier o Make).
                </li>
                <li>
                  Opcional: añade un segundo activador por tiempo (cada 5 minutos) sobre{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                    syncNewLeads
                  </code>{" "}
                  como respaldo.
                </li>
              </ol>
            </div>
          </div>

          <DialogFooter className="m-0 shrink-0 rounded-b-xl border-t bg-muted/50 px-6 py-3">
            <Button type="button" onClick={() => setOpenSheets(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Confirmar eliminación */}
      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar lead</DialogTitle>
            <DialogDescription>
              ¿Seguro que quieres eliminar el lead de{" "}
              <span className="font-medium text-foreground">
                {[deleting?.first_name, deleting?.last_name].filter(Boolean).join(" ") ||
                  deleting?.email ||
                  "este contacto"}
              </span>
              ? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isPending}
            >
              {isPending ? "Eliminando..." : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
