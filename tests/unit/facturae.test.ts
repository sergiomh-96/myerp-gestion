import { describe, expect, it } from "vitest";
import { buildFacturaeXml } from "@/lib/fiscal/facturae";

describe("Exportación Facturae 3.2.2", () => {
  it("genera XML bien formado con totales, emisor, cliente y escape de caracteres", () => {
    const xml = buildFacturaeXml({
      codigo: "F26-0001",
      fechaEmision: "2026-11-29",
      emisor: { nif: "B12345674", nombreFiscal: "Domótica & Control SL" },
      cliente: { nif: "12345678Z", nombre: "Cliente Prueba" },
      lineas: [
        {
          descripcion: "Termostato WiFi <Pro>",
          cantidad: 2,
          precioUnitario: 100,
          descuentoPct: 0,
          ivaPct: 21,
          baseLinea: 200,
        },
      ],
      totales: { baseImponible: 200, totalIva: 42, totalIrpf: 0, total: 242 },
    });

    expect(xml).toContain("<SchemaVersion>3.2.2</SchemaVersion>");
    expect(xml).toContain("<CorporateName>Domótica &amp; Control SL</CorporateName>");
    expect(xml).toContain("<ItemDescription>Termostato WiFi &lt;Pro&gt;</ItemDescription>");
    expect(xml).toContain("<InvoiceTotal>242.00</InvoiceTotal>");
  });
});
