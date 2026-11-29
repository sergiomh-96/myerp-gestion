import { describe, expect, it } from "vitest";
import {
  calculateBomCost,
  calculateMarginPercent,
  quantityWithScrap,
} from "@/lib/math/bom";
import { parseCsv } from "@/lib/csv/parse";

describe("Escandallos (BOM) — cálculo con decimal.js", () => {
  it("calcula cantidad con merma a 4 decimales", () => {
    expect(quantityWithScrap(2, 10).toFixed(4)).toBe("2.2000");
    expect(quantityWithScrap("1.5", "5").toFixed(4)).toBe("1.5750");
  });

  it("replica el caso de prueba del Termostato WiFi (materiales + merma + operaciones)", () => {
    const res = calculateBomCost(
      [
        { cantidad: 2, mermaPct: 10, costeUnitario: "2.50" }, // 5.5000
        { cantidad: 1, mermaPct: 0, costeUnitario: "3.00" },  // 3.0000
        { cantidad: 1, mermaPct: 0, costeUnitario: "4.00" },  // 4.0000
      ],
      [{ tiempoMinutos: 30, costeHora: "20.00" }], // 10.0000
      1,
      0,
    );

    expect(res.costeMateriales.toFixed(4)).toBe("12.5000");
    expect(res.costeOperaciones.toFixed(4)).toBe("10.0000");
    expect(res.costeUnitario.toFixed(4)).toBe("22.5000");
  });

  it("calcula margen teórico sobre precio de venta", () => {
    const margin = calculateMarginPercent("89.00", "22.50");
    expect(margin?.toFixed(2)).toBe("74.72");
    expect(calculateMarginPercent(0, 10)).toBeNull();
  });
});

describe("parseCsv", () => {
  it("soporta punto y coma, BOM UTF-8 y comillas escapadas", () => {
    const csv = '\uFEFFnombre;nif;email\n"Domótica ""Norte"" SL";B12345674;info@norte.es\n';
    const parsed = parseCsv(csv);
    expect(parsed.headers).toEqual(["nombre", "nif", "email"]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]?.["nombre"]).toBe('Domótica "Norte" SL');
    expect(parsed.rows[0]?.["nif"]).toBe("B12345674");
  });
});
