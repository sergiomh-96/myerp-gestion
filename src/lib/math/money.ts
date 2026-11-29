import Decimal from "decimal.js";

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export type NumericInput = string | number | Decimal;

export function toDecimal(value: NumericInput): Decimal {
  if (value instanceof Decimal) return value;
  return new Decimal(value);
}

/** Redondeo half-up a 2 decimales (importes totales e impuestos) */
export function roundMoney(value: NumericInput): Decimal {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Redondeo half-up a 4 decimales (precios unitarios, costes y cantidades) */
export function roundUnit(value: NumericInput): Decimal {
  return toDecimal(value).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
}

export function addMoney(...values: NumericInput[]): Decimal {
  return roundMoney(values.reduce<Decimal>((acc, v) => acc.plus(toDecimal(v)), new Decimal(0)));
}

export function subtractMoney(a: NumericInput, b: NumericInput): Decimal {
  return roundMoney(toDecimal(a).minus(toDecimal(b)));
}

export function multiplyMoney(a: NumericInput, b: NumericInput): Decimal {
  return roundMoney(toDecimal(a).times(toDecimal(b)));
}

export function applyPercentage(base: NumericInput, percent: NumericInput): Decimal {
  return roundMoney(toDecimal(base).times(toDecimal(percent)).dividedBy(100));
}

export function formatCurrency(value: NumericInput, currency = "EUR"): string {
  const num = roundMoney(value).toNumber();
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatPercent(value: NumericInput): string {
  const d = toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return `${d.toFixed(d.isInteger() ? 0 : 2).replace(".", ",")} %`;
}
