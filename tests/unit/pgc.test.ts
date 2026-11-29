import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import { buildSalesInvoiceJournal, isBalancedJournalEntry } from "@/lib/math/pgc";

describe("Contabilidad automática PGC (Partida Doble)", () => {
  it("cuadra asiento de factura con IVA 21% y retención IRPF 15%", () => {
    const apuntes = buildSalesInvoiceJournal({
      baseImponible: "1000.00",
      totalIva: "210.00",
      totalIrpf: "150.00",
      total: "1060.00",
    });

    expect(isBalancedJournalEntry(apuntes)).toBe(true);
    expect(apuntes.map((a) => a.cuenta)).toEqual(["430", "473", "700", "477"]);
  });

  it("detecta un asiento descuadrado", () => {
    expect(
      isBalancedJournalEntry([
        { cuenta: "430", debe: new Decimal("100.00"), haber: new Decimal(0) },
        { cuenta: "700", debe: new Decimal(0), haber: new Decimal("99.99") },
      ]),
    ).toBe(false);
  });
});
