import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { getContexto } from "@/lib/auth/context";
import { obtenerDocumentoDetalle } from "@/modules/ventas/queries/ventas";
import { renderDocumentoPdf } from "@/modules/ventas/components/documento-pdf";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getContexto();
  if (!ctx) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;
  const detalle = await obtenerDocumentoDetalle(ctx, id);
  if (!detalle || !detalle.emisor) {
    return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  }

  const codigo =
    detalle.documento.codigo_formateado ??
    `BORRADOR-${detalle.documento.id.slice(0, 8)}`;

  const buffer = await renderToBuffer(
    renderDocumentoPdf({
      tipo: detalle.documento.tipo,
      codigo,
      fecha: detalle.documento.fecha_emision,
      emisor: detalle.emisor,
      cliente: detalle.cliente,
      lineas: detalle.lineas,
      totales: detalle.documento,
      hashCorto: detalle.registroFacturacion?.hash_actual.slice(0, 24) ?? null,
    }),
  );

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${codigo}.pdf"`,
    },
  });
}
