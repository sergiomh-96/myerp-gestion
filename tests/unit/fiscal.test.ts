import { describe, expect, it } from "vitest";
import casos from "../fixtures/fiscal/casos-espana.json";
import {
  calculateDocumentTotals,
  type RegimenFiscal,
} from "@/lib/math/fiscal";

describe("Motor fiscal español (fixtures compartidos)", () => {
  for (const caso of casos) {
    it(caso.nombre, () => {
      const res = calculateDocumentTotals({
        regimenFiscal: caso.regimenFiscal as RegimenFiscal,
        aplicaIrpf: caso.aplicaIrpf,
        irpfPct: caso.irpfPct,
        lineas: caso.lineas,
      });

      expect(res.baseImponible.toFixed(2)).toBe(caso.esperado.baseImponible);
      expect(res.totalIva.toFixed(2)).toBe(caso.esperado.totalIva);
      expect(res.totalRecargo.toFixed(2)).toBe(caso.esperado.totalRecargo);
      expect(res.totalIrpf.toFixed(2)).toBe(caso.esperado.totalIrpf);
      expect(res.total.toFixed(2)).toBe(caso.esperado.total);
    });
  }
});
