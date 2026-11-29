import { describe, expect, it } from "vitest";
import { calculateWeightedAverageCost } from "@/lib/math/stock";

describe("Coste medio ponderado de stock", () => {
  it("calcula el coste medio ponderado en entradas sucesivas", () => {
    const cmp = calculateWeightedAverageCost({
      stockActual: 10,
      costeMedioActual: "10.00",
      cantidadEntrada: 10,
      costeEntrada: "20.00",
    });
    expect(cmp.toFixed(4)).toBe("15.0000");
  });

  it("mantiene el coste medio actual en salidas", () => {
    const cmp = calculateWeightedAverageCost({
      stockActual: 20,
      costeMedioActual: "15.00",
      cantidadEntrada: -5,
      costeEntrada: "0",
    });
    expect(cmp.toFixed(4)).toBe("15.0000");
  });

  it("maneja entradas con decimales sin errores de coma flotante", () => {
    const cmp = calculateWeightedAverageCost({
      stockActual: 3,
      costeMedioActual: "1.10",
      cantidadEntrada: 7,
      costeEntrada: "2.35",
    });
    // (3*1.10 + 7*2.35) / 10 = (3.30 + 16.45) / 10 = 1.9750
    expect(cmp.toFixed(4)).toBe("1.9750");
  });
});
