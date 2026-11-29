import { describe, expect, it } from "vitest";
import {
  addMoney,
  applyPercentage,
  formatCurrency,
  formatPercent,
  multiplyMoney,
  roundMoney,
  roundUnit,
  subtractMoney,
} from "@/lib/math/money";

describe("money.ts (aritmética exacta con decimal.js)", () => {
  it("evita errores clásicos de coma flotante (0.1 + 0.2)", () => {
    expect(addMoney(0.1, 0.2).toFixed(2)).toBe("0.30");
  });

  it("redondea half-up a 2 decimales", () => {
    expect(roundMoney("10.005").toFixed(2)).toBe("10.01");
    expect(roundMoney("10.004").toFixed(2)).toBe("10.00");
    expect(roundMoney("2.675").toFixed(2)).toBe("2.68");
  });

  it("mantiene 4 decimales para precios unitarios", () => {
    expect(roundUnit("1.23456").toFixed(4)).toBe("1.2346");
  });

  it("calcula IVA, restas y multiplicaciones exactas", () => {
    expect(applyPercentage("100.00", "21").toFixed(2)).toBe("21.00");
    expect(applyPercentage("19.99", "5.2").toFixed(2)).toBe("1.04");
    expect(multiplyMoney("3", "19.95").toFixed(2)).toBe("59.85");
    expect(subtractMoney("100.00", "33.33").toFixed(2)).toBe("66.67");
  });

  it("formatea importes y porcentajes en formato español", () => {
    expect(formatCurrency("1234.5")).toContain("1234,50");
    expect(formatPercent("5.2")).toBe("5,20 %");
    expect(formatPercent("21")).toBe("21 %");
  });
});
