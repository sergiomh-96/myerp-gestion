import { roundMoney } from "@/lib/math/money";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface FacturaeInput {
  codigo: string;
  fechaEmision: string;
  divisa?: string;
  emisor: { nif: string; nombreFiscal: string; direccion?: string | null; cp?: string | null; ciudad?: string | null; pais?: string | null };
  cliente: { nif: string; nombre: string };
  lineas: { descripcion: string; cantidad: number; precioUnitario: number; descuentoPct: number; ivaPct: number; baseLinea: number }[];
  totales: { baseImponible: number; totalIva: number; totalIrpf: number; total: number };
}

/** Genera XML Facturae 3.2.2 estructurado para exportación fiscal española */
export function buildFacturaeXml(input: FacturaeInput): string {
  const divisa = input.divisa ?? "EUR";
  const itemsXml = input.lineas
    .map(
      (l) => `      <InvoiceLine>
        <ItemDescription>${escapeXml(l.descripcion)}</ItemDescription>
        <Quantity>${l.cantidad}</Quantity>
        <UnitPriceWithoutTax>${l.precioUnitario.toFixed(4)}</UnitPriceWithoutTax>
        <TotalCost>${roundMoney(l.baseLinea).toFixed(2)}</TotalCost>
        <GrossAmount>${roundMoney(l.baseLinea).toFixed(2)}</GrossAmount>
        <TaxesOutputs>
          <Tax>
            <TaxTypeCode>01</TaxTypeCode>
            <TaxRate>${l.ivaPct.toFixed(2)}</TaxRate>
            <TaxableBase><TotalAmount>${roundMoney(l.baseLinea).toFixed(2)}</TotalAmount></TaxableBase>
          </Tax>
        </TaxesOutputs>
      </InvoiceLine>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<fe:Facturae xmlns:fe="http://www.facturae.gob.es/formato/Versiones/Facturaev3_2_2.xml">
  <FileHeader>
    <SchemaVersion>3.2.2</SchemaVersion>
    <Modality>I</Modality>
    <InvoiceIssuerType>EM</InvoiceIssuerType>
    <Batch>
      <BatchIdentifier>${escapeXml(input.emisor.nif)}${escapeXml(input.codigo)}</BatchIdentifier>
      <InvoicesCount>1</InvoicesCount>
      <TotalInvoicesAmount><TotalAmount>${roundMoney(input.totales.total).toFixed(2)}</TotalAmount></TotalInvoicesAmount>
      <TotalOutstandingAmount><TotalAmount>${roundMoney(input.totales.total).toFixed(2)}</TotalAmount></TotalOutstandingAmount>
      <TotalExecutableAmount><TotalAmount>${roundMoney(input.totales.total).toFixed(2)}</TotalAmount></TotalExecutableAmount>
      <InvoiceCurrencyCode>${escapeXml(divisa)}</InvoiceCurrencyCode>
    </Batch>
  </FileHeader>
  <Parties>
    <SellerParty>
      <TaxIdentification>
        <PersonTypeCode>J</PersonTypeCode>
        <ResidenceTypeCode>R</ResidenceTypeCode>
        <TaxIdentificationNumber>${escapeXml(input.emisor.nif)}</TaxIdentificationNumber>
      </TaxIdentification>
      <LegalEntity>
        <CorporateName>${escapeXml(input.emisor.nombreFiscal)}</CorporateName>
      </LegalEntity>
    </SellerParty>
    <BuyerParty>
      <TaxIdentification>
        <PersonTypeCode>J</PersonTypeCode>
        <ResidenceTypeCode>R</ResidenceTypeCode>
        <TaxIdentificationNumber>${escapeXml(input.cliente.nif)}</TaxIdentificationNumber>
      </TaxIdentification>
      <LegalEntity>
        <CorporateName>${escapeXml(input.cliente.nombre)}</CorporateName>
      </LegalEntity>
    </BuyerParty>
  </Parties>
  <Invoices>
    <Invoice>
      <InvoiceHeader>
        <InvoiceNumber>${escapeXml(input.codigo)}</InvoiceNumber>
        <InvoiceDocumentType>FC</InvoiceDocumentType>
        <InvoiceClass>OO</InvoiceClass>
      </InvoiceHeader>
      <InvoiceIssueData>
        <IssueDate>${escapeXml(input.fechaEmision)}</IssueDate>
        <InvoiceCurrencyCode>${escapeXml(divisa)}</InvoiceCurrencyCode>
        <TaxCurrencyCode>${escapeXml(divisa)}</TaxCurrencyCode>
        <LanguageName>es</LanguageName>
      </InvoiceIssueData>
      <InvoiceTotals>
        <TotalGrossAmount>${roundMoney(input.totales.baseImponible).toFixed(2)}</TotalGrossAmount>
        <TotalGrossAmountBeforeTaxes>${roundMoney(input.totales.baseImponible).toFixed(2)}</TotalGrossAmountBeforeTaxes>
        <TotalTaxOutputs>${roundMoney(input.totales.totalIva).toFixed(2)}</TotalTaxOutputs>
        <TotalTaxesWithheld>${roundMoney(input.totales.totalIrpf).toFixed(2)}</TotalTaxesWithheld>
        <InvoiceTotal>${roundMoney(input.totales.total).toFixed(2)}</InvoiceTotal>
        <TotalOutstandingAmount>${roundMoney(input.totales.total).toFixed(2)}</TotalOutstandingAmount>
        <TotalExecutableAmount>${roundMoney(input.totales.total).toFixed(2)}</TotalExecutableAmount>
      </InvoiceTotals>
      <Items>
${itemsXml}
      </Items>
    </Invoice>
  </Invoices>
</fe:Facturae>
`;
}
