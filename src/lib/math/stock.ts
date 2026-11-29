import Decimal from "decimal.js";
import { roundUnit, toDecimal, type NumericInput } from "@/lib/math/money";

/**
 * Calcula el nuevo coste medio ponderado tras una entrada de stock.
 * Réplica exacta de privado.trg_actualizar_existencias en PostgreSQL.
 */
export function calculateWeightedAverageCost(params: {
  stockActual: NumericInput;
  costeMedioActual: NumericInput;
  cantidadEntrada: NumericInput;
  costeEntrada: NumericInput;
}): Decimal {
  const actual = Decimal.max(toDecimal(params.stockActual), 0);
  const costeActual = toDecimal(params.costeMedioActual);
  const entrada = toDecimal(params.cantidadEntrada);
  const costeEntrada = toDecimal(params.costeEntrada);

  if (entrada.lte(0) || costeEntrada.lte(0)) {
    return roundUnit(costeActual);
  }

  const totalUnidades = actual.plus(entrada);
  if (totalUnidades.lte(0)) return roundUnit(costeActual);

  const valorTotal = actual.times(costeActual).plus(entrada.times(costeEntrada));
  return roundUnit(valorTotal.dividedBy(totalUnidades));
}
