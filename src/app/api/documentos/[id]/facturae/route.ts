import { NextResponse } from "next/server";
import { getContexto } from "@/lib/auth/context";
import { obtenerDocumentoDetalle } from "@/modules/ventas/queries/ventas";
import { buildFacturaeXml } from "@/lib/fiscal/facturae";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getContexto();
  if (!ctx) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { id } = await context.params;
  const detalle = await obtenerDocumentoDetalle(ctx, id);
  if (!detalle || !detalle.emisor || !detalle.documento.codigo_formateado) {
    return NextResponse.json(
      { error: "Solo se puede exportar Facturae de facturas emitidas" },
      { status: 400 },
    );
  }

  const xml = buildFacturaeXml({
    codigo: detalle.documento.codigo_formateado,
    fechaEmision: detalle.documento.fecha_emision,
    divisa: detalle.documento.divisa,
    emisor: {
      nif: detalle.emisor.nif,
      nombreFiscal: detalle.emisor.nombre_fiscal,
      direccion: detalle.emisor.direccion,
      cp: detalle.emisor.codigo_postal,
      ciudad: detalle.emisor.ciudad,
      pais: detalle.emisor.pais,
    },
    cliente: {
      nif: detalle.cliente?.nif ?? "00000000T",
      nombre: detalle.cliente?.nombre ?? "Cliente",
    },
    lineas: detalle.lineas.map((l) => ({
      descripcion: l.descripcion,
      cantidad: l.cantidad,
      precioUnitario: l.precio_unitario,
      descuentoPct: l.descuento_pct,
      ivaPct: l.iva_pct,
      baseLinea: l.base_linea,
    })),
    totales: {
      baseImponible: detalle.documento.base_imponible,
      totalIva: detalle.documento.total_iva,
      totalIrpf: detalle.documento.total_irpf,
      total: detalle.documento.total,
    },
  });

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${detalle.documento.codigo_formateado}.xml"`,
    },
  });
}
