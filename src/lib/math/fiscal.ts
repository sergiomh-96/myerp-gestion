import Decimal from "decimal.js";
import { roundMoney, toDecimal, type NumericInput } from "@/lib/math/money";

export type RegimenFiscal =
  | "iva_general"
  | "recargo_equivalencia"
  | "exento"
  | "intracomunitario"
  | "exportacion";

export interface FiscalLineInput {
  cantidad: NumericInput;
  precioUnitario: NumericInput;
  descuentoPct?: NumericInput;
  ivaPct?: NumericInput;
  recargoPct?: NumericInput;
  esTexto?: boolean;
  esOpcional?: boolean;
}

export interface FiscalLineResult {
  bruto: Decimal;
  baseLinea: Decimal;
  cuotaIva: Decimal;
  cuotaRecargo: Decimal;
  totalLinea: Decimal;
}

export interface FiscalTaxBreakdown {
  ivaPct: number;
  recargoPct: number;
  baseImponible: Decimal;
  cuotaIva: Decimal;
  cuotaRecargo: Decimal;
}

export interface FiscalDocumentResult {
  lineas: FiscalLineResult[];
  desglose: FiscalTaxBreakdown[];
  subtotalBruto: Decimal;
  totalDescuento: Decimal;
  baseImponible: Decimal;
  totalIva: Decimal;
  totalRecargo: Decimal;
  totalIrpf: Decimal;
  total: Decimal;
}

/**
 * Réplica exacta en decimal.js de public.fn_calcular_documento (PostgreSQL).
 * Orden por línea: base = round(cantidad * precio * (1 - dto/100), 2) -> IVA -> Recargo -> IRPF en cabecera.
 */
export function calculateDocumentTotals(params: {
  lineas: FiscalLineInput[];
  regimenFiscal: RegimenFiscal;
  aplicaIrpf?: boolean;
  irpfPct?: NumericInput;
}): FiscalDocumentResult {
  const sinIva =
    params.regimenFiscal === "exento" ||
    params.regimenFiscal === "intracomunitario" ||
    params.regimenFiscal === "exportacion";
  const conRecargo = params.regimenFiscal === "recargo_equivalencia";

  let subtotalBruto = new Decimal(0);
  let baseImponible = new Decimal(0);
  let totalIva = new Decimal(0);
  let totalRecargo = new Decimal(0);

  const breakdownMap = new Map<string, FiscalTaxBreakdown>();
  const lineasRes: FiscalLineResult[] = [];

  for (const l of params.lineas) {
    if (l.esTexto || l.esOpcional) {
      lineasRes.push({
        bruto: new Decimal(0),
        baseLinea: new Decimal(0),
        cuotaIva: new Decimal(0),
        cuotaRecargo: new Decimal(0),
        totalLinea: new Decimal(0),
      });
      continue;
    }

    const cant = toDecimal(l.cantidad);
    const precio = toDecimal(l.precioUnitario);
    const dtoPct = toDecimal(l.descuentoPct ?? 0);
    const ivaPct = sinIva ? new Decimal(0) : toDecimal(l.ivaPct ?? 21);
    const recPct = conRecargo ? toDecimal(l.recargoPct ?? 0) : new Decimal(0);

    const bruto = roundMoney(cant.times(precio));
    const factorDto = new Decimal(1).minus(dtoPct.dividedBy(100));
    const baseLinea = roundMoney(cant.times(precio).times(factorDto));
    const cuotaIva = sinIva
      ? new Decimal(0)
      : roundMoney(baseLinea.times(ivaPct.dividedBy(100)));
    const cuotaRecargo = conRecargo
      ? roundMoney(baseLinea.times(recPct.dividedBy(100)))
      : new Decimal(0);
    const totalLinea = roundMoney(baseLinea.plus(cuotaIva).plus(cuotaRecargo));

    lineasRes.push({ bruto, baseLinea, cuotaIva, cuotaRecargo, totalLinea });

    subtotalBruto = subtotalBruto.plus(bruto);
    baseImponible = baseImponible.plus(baseLinea);
    totalIva = totalIva.plus(cuotaIva);
    totalRecargo = totalRecargo.plus(cuotaRecargo);

    const key = `${ivaPct.toFixed(4)}|${recPct.toFixed(4)}`;
    const prev = breakdownMap.get(key);
    if (prev) {
      prev.baseImponible = roundMoney(prev.baseImponible.plus(baseLinea));
      prev.cuotaIva = roundMoney(prev.cuotaIva.plus(cuotaIva));
      prev.cuotaRecargo = roundMoney(prev.cuotaRecargo.plus(cuotaRecargo));
    } else {
      breakdownMap.set(key, {
        ivaPct: ivaPct.toNumber(),
        recargoPct: recPct.toNumber(),
        baseImponible: baseLinea,
        cuotaIva,
        cuotaRecargo,
      });
    }
  }

  subtotalBruto = roundMoney(subtotalBruto);
  baseImponible = roundMoney(baseImponible);
  totalIva = roundMoney(totalIva);
  totalRecargo = roundMoney(totalRecargo);
  const totalDescuento = roundMoney(subtotalBruto.minus(baseImponible));

  const totalIrpf = params.aplicaIrpf
    ? roundMoney(baseImponible.times(toDecimal(params.irpfPct ?? 0).dividedBy(100)))
    : new Decimal(0);

  const total = roundMoney(
    baseImponible.plus(totalIva).plus(totalRecargo).minus(totalIrpf),
  );

  return {
    lineas: lineasRes,
    desglose: Array.from(breakdownMap.values()),
    subtotalBruto,
    totalDescuento,
    baseImponible,
    totalIva,
    totalRecargo,
    totalIrpf,
    total,
  };
}
