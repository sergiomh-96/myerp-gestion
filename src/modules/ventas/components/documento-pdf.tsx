import React from "react";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatCurrency } from "@/lib/math/money";

const styles = StyleSheet.create({
  page: { padding: 36, paddingBottom: 110, fontSize: 10, fontFamily: "Helvetica", color: "#0f172a" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, gap: 16 },
  headerLeft: { width: "52%" },
  headerRight: { width: "44%", alignItems: "flex-end" },
  logo: { maxWidth: 130, maxHeight: 48, objectFit: "contain", marginBottom: 6 },
  title: { fontSize: 18, fontWeight: "bold", textTransform: "uppercase" },
  muted: { color: "#64748b", fontSize: 9 },
  boxRow: {
    marginTop: 12,
    padding: 10,
    backgroundColor: "#f8fafc",
    borderRadius: 4,
    gap: 8,
  },
  boxDivider: {
    borderTopWidth: 0.5,
    borderTopColor: "#e2e8f0",
    paddingTop: 6,
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 6,
    marginBottom: 6,
    fontWeight: "bold",
  },
  row: { flexDirection: "row", paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  colDesc: { flex: 4 },
  colNum: { flex: 1.2, textAlign: "right" },
  presHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 6,
    marginBottom: 6,
    fontWeight: "bold",
    fontSize: 8.5,
    gap: 4,
  },
  presRow: {
    flexDirection: "row",
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    fontSize: 8.5,
    gap: 4,
  },
  presColRef: { flex: 2.15 },
  presColDesc: { flex: 2.65 },
  presColCant: { flex: 0.55, textAlign: "right" },
  presColPrecio: { flex: 1.0, textAlign: "right" },
  presColDto: { flex: 0.6, textAlign: "right" },
  presColNetoUd: { flex: 1.05, textAlign: "right" },
  presColNetoTot: { flex: 1.15, textAlign: "right" },
  totals: { marginTop: 18, alignSelf: "flex-end", width: 220, gap: 4 },
  totalRow: { flexDirection: "row", justifyContent: "space-between" },
  grandTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#0f172a",
    paddingTop: 6,
    marginTop: 4,
    fontSize: 12,
    fontWeight: "bold",
  },
  clausulaBox: {
    marginTop: 22,
    padding: 10,
    backgroundColor: "#f8fafc",
    borderRadius: 4,
    borderLeftWidth: 2,
    borderLeftColor: "#94a3b8",
  },
  clausulaTitle: { fontSize: 8.5, fontWeight: "bold", color: "#334155", marginBottom: 3 },
  clausulaText: { fontSize: 8.5, color: "#475569", lineHeight: 1.35 },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    borderTopWidth: 0.5,
    borderTopColor: "#cbd5e1",
    paddingTop: 6,
    fontSize: 7.5,
    color: "#64748b",
    lineHeight: 1.3,
  },
});

export interface DocumentoPdfProps {
  tipo: string;
  codigo: string;
  fecha: string;
  emisor: { nombre_fiscal: string; nif: string; direccion?: string | null; iban?: string | null; pie_legal?: string | null };
  cliente: { nombre: string; nif?: string | null; email?: string | null; telefono?: string | null } | null;
  lineas: {
    referencia?: string | null;
    descripcion: string;
    cantidad: number;
    precio_unitario: number;
    descuento_pct: number;
    iva_pct: number;
    base_linea: number;
  }[];
  totales: { base_imponible: number; total_iva: number; total_recargo: number; total_irpf: number; total: number };
  clausulaTipo?: string | null;
  pieLegal?: string | null;
  logoSrc?: string | null;
  hashCorto?: string | null;
}

export function renderDocumentoPdf(props: DocumentoPdfProps) {
  return DocumentoPdf(props);
}

export function DocumentoPdf({
  tipo,
  codigo,
  fecha,
  emisor,
  cliente,
  lineas,
  totales,
  clausulaTipo,
  pieLegal,
  logoSrc,
  hashCorto,
}: DocumentoPdfProps) {
  const pieFinal = pieLegal ?? emisor.pie_legal ?? null;
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>{tipo}</Text>
            <Text style={styles.muted}>Nº {codigo}</Text>
            <Text style={styles.muted}>Fecha: {fecha}</Text>

            <View style={styles.boxRow}>
              <View>
                <Text style={{ fontWeight: "bold", marginBottom: 4 }}>Cliente</Text>
                <Text>{cliente?.nombre ?? "Cliente sin asignar"}</Text>
                {cliente?.nif ? <Text style={styles.muted}>NIF: {cliente.nif}</Text> : null}
                {cliente?.email ? <Text style={styles.muted}>{cliente.email}</Text> : null}
                {cliente?.telefono ? (
                  <Text style={styles.muted}>Tel: {cliente.telefono}</Text>
                ) : null}
              </View>
              {emisor.iban ? (
                <View style={styles.boxDivider}>
                  <Text style={{ fontWeight: "bold", marginBottom: 4 }}>Datos de pago</Text>
                  <Text style={styles.muted}>IBAN: {emisor.iban}</Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={styles.headerRight}>
            {logoSrc ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={logoSrc} style={styles.logo} />
            ) : null}
            <Text style={{ fontWeight: "bold", fontSize: 12 }}>{emisor.nombre_fiscal}</Text>
            <Text style={styles.muted}>NIF: {emisor.nif}</Text>
            {emisor.direccion ? <Text style={styles.muted}>{emisor.direccion}</Text> : null}
          </View>
        </View>

        {tipo === "presupuesto" ? (
          <>
            <View style={styles.presHeader}>
              <Text style={styles.presColRef}>Referencia</Text>
              <Text style={styles.presColDesc}>Descripción</Text>
              <Text style={styles.presColCant}>Cant.</Text>
              <Text style={styles.presColPrecio}>Base</Text>
              <Text style={styles.presColDto}>Dto.</Text>
              <Text style={styles.presColNetoUd}>Neto Ud.</Text>
              <Text style={styles.presColNetoTot}>Neto Total</Text>
            </View>

            {lineas.map((l, i) => {
              const precioNetoUnitario =
                l.precio_unitario * (1 - (l.descuento_pct || 0) / 100);
              return (
                <View key={i} style={styles.presRow}>
                  <Text style={[styles.presColRef, { fontSize: 7.5 }]}>
                    {l.referencia ?? "—"}
                  </Text>
                  <Text style={styles.presColDesc}>{l.descripcion}</Text>
                  <Text style={styles.presColCant}>{l.cantidad}</Text>
                  <Text style={styles.presColPrecio}>
                    {formatCurrency(l.precio_unitario)}
                  </Text>
                  <Text style={styles.presColDto}>{l.descuento_pct}%</Text>
                  <Text style={styles.presColNetoUd}>
                    {formatCurrency(precioNetoUnitario)}
                  </Text>
                  <Text style={styles.presColNetoTot}>
                    {formatCurrency(l.base_linea)}
                  </Text>
                </View>
              );
            })}
          </>
        ) : (
          <>
            <View style={styles.tableHeader}>
              <Text style={styles.colDesc}>Descripción</Text>
              <Text style={styles.colNum}>Cant.</Text>
              <Text style={styles.colNum}>Precio</Text>
              <Text style={styles.colNum}>Dto.</Text>
              <Text style={styles.colNum}>IVA</Text>
              <Text style={styles.colNum}>Base</Text>
            </View>

            {lineas.map((l, i) => (
              <View key={i} style={styles.row}>
                <Text style={styles.colDesc}>{l.descripcion}</Text>
                <Text style={styles.colNum}>{l.cantidad}</Text>
                <Text style={styles.colNum}>{formatCurrency(l.precio_unitario)}</Text>
                <Text style={styles.colNum}>{l.descuento_pct}%</Text>
                <Text style={styles.colNum}>{l.iva_pct}%</Text>
                <Text style={styles.colNum}>{formatCurrency(l.base_linea)}</Text>
              </View>
            ))}
          </>
        )}

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text>Base imponible</Text>
            <Text>{formatCurrency(totales.base_imponible)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>IVA</Text>
            <Text>{formatCurrency(totales.total_iva)}</Text>
          </View>
          {totales.total_recargo > 0 ? (
            <View style={styles.totalRow}>
              <Text>Recargo equivalencia</Text>
              <Text>{formatCurrency(totales.total_recargo)}</Text>
            </View>
          ) : null}
          {totales.total_irpf > 0 ? (
            <View style={styles.totalRow}>
              <Text>Retención IRPF</Text>
              <Text>-{formatCurrency(totales.total_irpf)}</Text>
            </View>
          ) : null}
          <View style={styles.grandTotal}>
            <Text>TOTAL</Text>
            <Text>{formatCurrency(totales.total)}</Text>
          </View>
        </View>

        {clausulaTipo ? (
          <View style={styles.clausulaBox}>
            <Text style={styles.clausulaTitle}>Condiciones ({tipo})</Text>
            <Text style={styles.clausulaText}>{clausulaTipo}</Text>
          </View>
        ) : null}

        <View style={styles.footer} fixed>
          {pieFinal ? <Text>{pieFinal}</Text> : null}
          {hashCorto ? (
            <Text style={{ marginTop: 3 }}>
              Registro verificable (hash encadenado): {hashCorto}
            </Text>
          ) : null}
        </View>
      </Page>
    </Document>
  );
}
