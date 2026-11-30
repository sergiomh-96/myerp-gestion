export interface ClausulasDocumentos {
  presupuesto: string;
  pedido: string;
  albaran: string;
  factura: string;
}

export const DEFAULT_CLAUSULAS_DOCUMENTOS: ClausulasDocumentos = {
  presupuesto:
    "Presupuesto válido durante 30 días desde la fecha de emisión. Los precios no incluyen trabajos o materiales no especificados expresamente. La aceptación de este presupuesto implica la conformidad con las condiciones de pago indicadas.",
  pedido:
    "Los plazos de entrega son estimados a partir de la confirmación del pedido y recepción del anticipo, si procede. Cualquier modificación posterior podrá afectar al plazo y precio acordados.",
  albaran:
    "La firma del presente albarán acredita la recepción conforme de la mercancía detallada. Cualquier incidencia o rotura deberá comunicarse en un plazo máximo de 24–48 horas desde la entrega.",
  factura:
    "Forma de pago: transferencia bancaria a la cuenta IBAN indicada, haciendo constar el número de factura como concepto. La mercancía entregada permanecerá en propiedad del emisor hasta el abono íntegro de la factura.",
};

export function buildDefaultPieLegal(emisor?: {
  nombre_fiscal?: string | null;
  nif?: string | null;
  direccion?: string | null;
  codigo_postal?: string | null;
  ciudad?: string | null;
  email?: string | null;
}): string {
  const razon = emisor?.nombre_fiscal?.trim() || "[RAZÓN SOCIAL]";
  const nif = emisor?.nif?.trim() || "[NIF/CIF]";
  const dirParts = [
    emisor?.direccion?.trim(),
    emisor?.codigo_postal?.trim(),
    emisor?.ciudad?.trim(),
  ].filter(Boolean);
  const domicilio = dirParts.length > 0 ? dirParts.join(", ") : "[Dirección completa]";
  const email = emisor?.email?.trim() || "[email@empresa.es]";

  return `${razon}, con NIF ${nif} y domicilio en ${domicilio}.\nProtección de datos (RGPD / LOPDGDD): En cumplimiento del Reglamento (UE) 2016/679 y la LO 3/2018, le informamos de que sus datos personales serán tratados por ${razon} con la finalidad de gestionar la relación comercial, presupuestaria, logística y de facturación, así como el cumplimiento de obligaciones legales. Puede ejercer sus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a ${email}.`;
}

export function parseClausulasDocumentos(raw: unknown): ClausulasDocumentos {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    presupuesto:
      typeof obj.presupuesto === "string" && obj.presupuesto.trim().length > 0
        ? obj.presupuesto
        : DEFAULT_CLAUSULAS_DOCUMENTOS.presupuesto,
    pedido:
      typeof obj.pedido === "string" && obj.pedido.trim().length > 0
        ? obj.pedido
        : DEFAULT_CLAUSULAS_DOCUMENTOS.pedido,
    albaran:
      typeof obj.albaran === "string" && obj.albaran.trim().length > 0
        ? obj.albaran
        : DEFAULT_CLAUSULAS_DOCUMENTOS.albaran,
    factura:
      typeof obj.factura === "string" && obj.factura.trim().length > 0
        ? obj.factura
        : DEFAULT_CLAUSULAS_DOCUMENTOS.factura,
  };
}

export function getClausulaPorTipo(
  rawClausulas: unknown,
  tipoDocumento: string,
): string {
  const c = parseClausulasDocumentos(rawClausulas);
  if (tipoDocumento === "presupuesto") return c.presupuesto;
  if (tipoDocumento === "pedido") return c.pedido;
  if (tipoDocumento === "albaran") return c.albaran;
  return c.factura;
}

export function getPieLegalEfectivo(emisor?: {
  nombre_fiscal?: string | null;
  nif?: string | null;
  direccion?: string | null;
  codigo_postal?: string | null;
  ciudad?: string | null;
  email?: string | null;
  pie_legal?: string | null;
} | null): string {
  if (emisor?.pie_legal && emisor.pie_legal.trim().length > 0) {
    return emisor.pie_legal.trim();
  }
  return buildDefaultPieLegal(emisor ?? undefined);
}
