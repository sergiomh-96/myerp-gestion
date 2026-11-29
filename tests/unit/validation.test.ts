import { describe, expect, it } from "vitest";
import { isValidSpanishTaxId, normalizeTaxId } from "@/lib/validation/nif";
import { formatIban, isValidIban } from "@/lib/validation/iban";

describe("validación de NIF / NIE / CIF", () => {
  it("acepta DNI, NIE y CIF válidos", () => {
    expect(isValidSpanishTaxId("12345678Z")).toBe(true);
    expect(isValidSpanishTaxId("12345678-z")).toBe(true);
    expect(isValidSpanishTaxId("X1234567L")).toBe(true);
    expect(isValidSpanishTaxId("B12345674")).toBe(true);
    expect(normalizeTaxId(" b-1234 5674 ")).toBe("B12345674");
  });

  it("rechaza identificadores con dígito de control incorrecto", () => {
    expect(isValidSpanishTaxId("12345678A")).toBe(false);
    expect(isValidSpanishTaxId("B12345670")).toBe(false);
    expect(isValidSpanishTaxId("1234")).toBe(false);
  });
});

describe("validación de IBAN", () => {
  it("acepta IBAN españoles válidos", () => {
    expect(isValidIban("ES9121000418450200051332")).toBe(true);
    expect(isValidIban("ES79 2100 0813 6101 2345 6789")).toBe(true);
    expect(formatIban("ES9121000418450200051332")).toBe(
      "ES91 2100 0418 4502 0005 1332",
    );
  });

  it("rechaza IBAN inválidos", () => {
    expect(isValidIban("ES0021000418450200051332")).toBe(false);
    expect(isValidIban("ES912100")).toBe(false);
  });
});
