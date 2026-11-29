import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatCurrency } from "@/lib/math/money";

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: "Helvetica", color: "#0f172a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  title: { fontSize: 18, fontWeight: "bold", textTransform: "uppercase" },
  muted: { color: "#64748b", fontSize: 9 },
  boxRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20, gap: 16 },
  box: { flex: 1, padding: 10, backgroundColor: "#f8fafc", borderRadius: 4 },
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
  footer: { position: "absolute", bottom: 28, left: 36, right: 36, fontSize: 8, color: "#64748b" },
});

export interface DocumentoPdfProps {
  tipo: string;
  codigo: string;
  fecha: string;
  emisor: { nombre_fiscal: string; nif: string; direccion?: string | null; iban?: string | null; pie_legal?: string | null };
  cliente: { nombre: string; nif?: string | null; email?: string | null } | null;
  lineas: { descripcion: string; cantidad: number; precio_unitario: number; descuento_pct: number; iva_pct: number; base_linea: number }[];
  totales: { base_imponible: number; total_iva: number; total_recargo: number; total_irpf: number; total: number };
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
  hashCorto,
}: DocumentoPdfProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{tipo}</Text>
            <Text style={styles.muted}>Nº {codigo}</Text>
            <Text style={styles.muted}>Fecha: {fecha}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontWeight: "bold", fontSize: 12 }}>{emisor.nombre_fiscal}</Text>
            <Text style={styles.muted}>NIF: {emisor.nif}</Text>
            {emisor.direccion ? <Text style={styles.muted}>{emisor.direccion}</Text> : null}
          </View>
        </View>

        <View style={styles.boxRow}>
          <View style={styles.box}>
            <Text style={{ fontWeight: "bold", marginBottom: 4 }}>Cliente</Text>
            <Text>{cliente?.nombre ?? "Cliente sin asignar"}</Text>
            {cliente?.nif ? <Text style={styles.muted}>NIF: {cliente.nif}</Text> : null}
            {cliente?.email ? <Text style={styles.muted}>{cliente.email}</Text> : null}
          </View>
          {emisor.iban ? (
            <View style={styles.box}>
              <Text style={{ fontWeight: "bold", marginBottom: 4 }}>Datos de pago</Text>
              <Text style={styles.muted}>IBAN: {emisor.iban}</Text>
            </View>
          ) : null}
        </View>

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

        <View style={styles.footer}>
          {emisor.pie_legal ? <Text>{emisor.pie_legal}</Text> : null}
          {hashCorto ? (
            <Text>Registro verificable (hash encadenado): {hashCorto}</Text>
          ) : null}
        </View>
      </Page>
    </Document>
  );
}
