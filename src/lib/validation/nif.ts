const NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";
const CIF_CONTROL_LETTERS = "JABCDEFGHI";
const CIF_LETTER_ONLY = new Set(["K", "P", "Q", "S", "N", "W"]);
const CIF_DIGIT_ONLY = new Set(["A", "B", "E", "H"]);

export function normalizeTaxId(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]/g, "");
}

/** Valida NIF (DNI), NIE y CIF españoles */
export function isValidSpanishTaxId(raw: string): boolean {
  const value = normalizeTaxId(raw);
  if (value.length !== 9) return false;

  // DNI: 8 dígitos + letra
  if (/^\d{8}[A-Z]$/.test(value)) {
    const num = Number.parseInt(value.slice(0, 8), 10);
    return NIF_LETTERS[num % 23] === value[8];
  }

  // NIE: X/Y/Z + 7 dígitos + letra
  if (/^[XYZ]\d{7}[A-Z]$/.test(value)) {
    const prefixMap: Record<string, string> = { X: "0", Y: "1", Z: "2" };
    const prefix = prefixMap[value[0] ?? ""];
    if (prefix === undefined) return false;
    const num = Number.parseInt(`${prefix}${value.slice(1, 8)}`, 10);
    return NIF_LETTERS[num % 23] === value[8];
  }

  // CIF: letra + 7 dígitos + dígito/letra de control
  if (/^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(value)) {
    const first = value[0] ?? "";
    const digits = value.slice(1, 8);
    const control = value[8] ?? "";

    let sumEven = 0;
    let sumOdd = 0;

    for (let i = 0; i < digits.length; i++) {
      const d = Number.parseInt(digits[i] ?? "0", 10);
      if (i % 2 === 1) {
        sumEven += d;
      } else {
        const doubled = d * 2;
        sumOdd += Math.floor(doubled / 10) + (doubled % 10);
      }
    }

    const total = sumEven + sumOdd;
    const controlDigit = (10 - (total % 10)) % 10;
    const controlLetter = CIF_CONTROL_LETTERS[controlDigit] ?? "";

    if (CIF_LETTER_ONLY.has(first)) return control === controlLetter;
    if (CIF_DIGIT_ONLY.has(first)) return control === String(controlDigit);
    return control === String(controlDigit) || control === controlLetter;
  }

  return false;
}
