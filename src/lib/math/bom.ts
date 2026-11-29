import Decimal from "decimal.js";
import { roundUnit, toDecimal, type NumericInput } from "@/lib/math/money";

export interface BomLineInput {
  cantidad: NumericInput;
  mermaPct: NumericInput;
  costeUnitario: NumericInput;
}

export interface BomOperationInput {
  tiempoMinutos: NumericInput;
  costeHora: NumericInput;
}

export interface BomCostSummary {
  costeMateriales: Decimal;
  costeOperaciones: Decimal;
  costeIndirecto: Decimal;
  costeUnitario: Decimal;
}

/** Calcula cantidad con merma: cantidad * (1 + mermaPct / 100) con 4 decimales */
export function quantityWithScrap(
  cantidad: NumericInput,
  mermaPct: NumericInput,
): Decimal {
  const factor = new Decimal(1).plus(toDecimal(mermaPct).dividedBy(100));
  return roundUnit(toDecimal(cantidad).times(factor));
}

/** Calcula coste unitario de escandallo (réplica exacta en decimal.js de fn_calcular_coste_escandallo) */
export function calculateBomCost(
  lineas: BomLineInput[],
  operaciones: BomOperationInput[],
  cantidadBase: NumericInput = 1,
  costeIndirecto: NumericInput = 0,
): BomCostSummary {
  const base = toDecimal(cantidadBase);
  if (base.lte(0)) {
    throw new Error("cantidadBase debe ser mayor que 0");
  }

  let mat = new Decimal(0);
  for (const l of lineas) {
    const qtyPerUnit = toDecimal(l.cantidad).dividedBy(base);
    const qtyScrap = quantityWithScrap(qtyPerUnit, l.mermaPct);
    mat = mat.plus(roundUnit(qtyScrap.times(toDecimal(l.costeUnitario))));
  }
  mat = roundUnit(mat);

  let ops = new Decimal(0);
  for (const op of operaciones) {
    const opCost = toDecimal(op.tiempoMinutos)
      .dividedBy(60)
      .times(toDecimal(op.costeHora))
      .dividedBy(base);
    ops = ops.plus(roundUnit(opCost));
  }
  ops = roundUnit(ops);

  const ind = roundUnit(toDecimal(costeIndirecto).dividedBy(base));
  const total = roundUnit(mat.plus(ops).plus(ind));

  return {
    costeMateriales: mat,
    costeOperaciones: ops,
    costeIndirecto: ind,
    costeUnitario: total,
  };
}

/** Margen teórico porcentual sobre precio de venta: ((pvp - coste) / pvp) * 100 */
export function calculateMarginPercent(
  precioVenta: NumericInput,
  costeUnitario: NumericInput,
): Decimal | null {
  const pvp = toDecimal(precioVenta);
  if (pvp.lte(0)) return null;
  const coste = toDecimal(costeUnitario);
  return pvp.minus(coste).dividedBy(pvp).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}
