import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { getContexto } from "@/lib/auth/context";
import { getClausulaPorTipo, getPieLegalEfectivo } from "@/lib/constants/legal-texts";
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

  let logoSrc: string | null = null;
  if (detalle.emisor.logo_path) {
    const supabase = await createClient();
    const { data: blob } = await supabase.storage
      .from("logos")
      .download(detalle.emisor.logo_path);
    if (blob) {
      const mime = blob.type || (detalle.emisor.logo_path.endsWith(".png") ? "image/png" : "image/jpeg");
      const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
      logoSrc = `data:${mime};base64,${base64}`;
    }
  }

  const codigo =
    detalle.documento.codigo_formateado ??
    `BORRADOR-${detalle.documento.id.slice(0, 8)}`;

  const refByArtId = new Map(
    detalle.articulos.map((a) => [a.id, a.referencia]),
  );

  const buffer = await renderToBuffer(
    renderDocumentoPdf({
      tipo: detalle.documento.tipo,
      codigo,
      fecha: detalle.documento.fecha_emision,
      emisor: detalle.emisor,
      cliente: detalle.cliente,
      lineas: detalle.lineas.map((l) => ({
        ...l,
        referencia:
          l.referencia?.trim() ||
          (l.articulo_id ? (refByArtId.get(l.articulo_id) ?? null) : null),
      })),
      totales: detalle.documento,
      clausulaTipo: getClausulaPorTipo(
        detalle.emisor.clausulas_documentos,
        detalle.documento.tipo,
      ),
      pieLegal: getPieLegalEfectivo(detalle.emisor),
      logoSrc,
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
