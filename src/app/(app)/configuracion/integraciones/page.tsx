import { requireContexto } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/layout/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function IntegracionesPage() {
  const ctx = await requireContexto();
  const supabase = await createClient();
  const { data: eventos } = await supabase
    .from("webhook_eventos")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .order("creado_en", { ascending: false })
    .limit(30);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://<tu-proyecto>.supabase.co";

  const integraciones = [
    {
      nombre: "Shopify (Pedidos)",
      descripcion: "Recibe pedidos con verificación HMAC-SHA256 e idempotencia.",
      endpoint: `${supabaseUrl}/functions/v1/shopify-orders-webhook`,
    },
    {
      nombre: "Meta Ads (Lead Ads)",
      descripcion: "Importa leads de formularios como clientes potenciales.",
      endpoint: `${supabaseUrl}/functions/v1/meta-leads-webhook`,
    },
    {
      nombre: "Google Sheets (Leads)",
      descripcion: "Sincroniza leads de Meta Ads / TikTok desde Google Sheets en tiempo real.",
      endpoint: "/api/webhooks/leads",
    },
    {
      nombre: "Facturae XML 3.2.2",
      descripcion: "Exportación XML disponible directamente en cada factura emitida.",
      endpoint: "/api/documentos/[id]/facturae",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Integraciones y webhooks</h1>
        <p className="text-sm text-muted-foreground">
          Endpoints seguros con verificación criptográfica e idempotencia en PostgreSQL.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {integraciones.map((intg) => (
          <Card key={intg.nombre}>
            <CardHeader>
              <CardTitle className="text-base">{intg.nombre}</CardTitle>
              <CardDescription>{intg.descripcion}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="break-all rounded bg-muted p-2 font-mono text-[11px]">
                {intg.endpoint}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historial de eventos webhook</CardTitle>
          <CardDescription>Últimos 30 eventos recibidos (deduplicados por proveedor + evento_id)</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Evento ID</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(eventos ?? []).map((ev) => (
                <TableRow key={ev.id}>
                  <TableCell className="text-xs tabular-nums text-muted-foreground">
                    {new Date(ev.creado_en).toLocaleString("es-ES")}
                  </TableCell>
                  <TableCell className="font-medium capitalize">{ev.proveedor}</TableCell>
                  <TableCell className="font-mono text-xs">{ev.evento_id}</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={
                        ev.estado === "procesado"
                          ? "pagada"
                          : ev.estado === "fallido"
                            ? "vencida"
                            : "borrador"
                      }
                      label={ev.estado}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
