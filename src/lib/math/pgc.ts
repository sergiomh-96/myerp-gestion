import Decimal from "decimal.js";
import { roundMoney, toDecimal, type NumericInput } from "@/lib/math/money";

export interface ApuntePgc {
  cuenta: string;
  debe: Decimal;
  haber: Decimal;
}

/** Valida el principio de partida doble: SUM(debe) === SUM(haber) > 0 */
export function isBalancedJournalEntry(apuntes: ApuntePgc[]): boolean {
  let sumDebe = new Decimal(0);
  let sumHaber = new Decimal(0);
  for (const a of apuntes) {
    sumDebe = sumDebe.plus(roundMoney(a.debe));
    sumHaber = sumHaber.plus(roundMoney(a.haber));
  }
  return sumDebe.gt(0) && sumDebe.equals(sumHaber);
}

/** Construye los apuntes PGC para una factura emitida (430 + 473 / 700 + 477) */
export function buildSalesInvoiceJournal(params: {
  baseImponible: NumericInput;
  totalIva: NumericInput;
  totalRecargo?: NumericInput;
  totalIrpf?: NumericInput;
  total: NumericInput;
}): ApuntePgc[] {
  const base = roundMoney(params.baseImponible);
  const ivaTotal = roundMoney(
    toDecimal(params.totalIva).plus(toDecimal(params.totalRecargo ?? 0)),
  );
  const irpf = roundMoney(params.totalIrpf ?? 0);
  const total = roundMoney(params.total);

  const apuntes: ApuntePgc[] = [
    { cuenta: "430", debe: total, haber: new Decimal(0) },
  ];
  if (irpf.gt(0)) {
    apuntes.push({ cuenta: "473", debe: irpf, haber: new Decimal(0) });
  }
  if (base.gt(0)) {
    apuntes.push({ cuenta: "700", debe: new Decimal(0), haber: base });
  }
  if (ivaTotal.gt(0)) {
    apuntes.push({ cuenta: "477", debe: new Decimal(0), haber: ivaTotal });
  }
  return apuntes;
}
