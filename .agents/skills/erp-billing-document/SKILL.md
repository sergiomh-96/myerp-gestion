---
name: erp-billing-document
description: Implementa el ciclo completo de documentos comerciales (presupuestos con versiones, pedidos, albaranes y facturas), cálculo fiscal dual y generación de PDFs.
---

# Procedimiento para Documentos Comerciales y Facturación

Al desarrollar o ampliar módulos de ventas o facturación:

1. **Motor de Cálculo Fiscal Dual:**
   - La fuente de verdad es la función PostgreSQL `fn_calcular_documento`.
   - Mantén la réplica exacta en `src/lib/math/fiscal.ts` usando `decimal.js` para vista previa en el editor.
   - Orden por línea: base − descuento → IVA (21/10/4/0%) → recargo de equivalencia (si aplica al cliente) → retención IRPF (si aplica).
   - Valida ambos motores contra los mismos fixtures en `tests/fixtures/fiscal/*.json`.

2. **Versiones, Partidas y Conversión Encadenada:**
   - Presupuestos con versiones (`presupuesto_raiz_id`, V1/V2/V3) y capítulos (`documento_partidas`).
   - Trazabilidad `Presupuesto -> Pedido -> Albarán -> Factura` total o parcial mediante `documento_origen_id` y `documentos_venta_relaciones`, preservando precios históricos.

3. **Emisión Atómica, Inmutabilidad y Hash Encadenado:**
   - La emisión se ejecuta en una sola transacción mediante `fn_emitir_factura`: valida datos, reserva número correlativo con `fn_reservar_numero`, congela datos fiscales, genera vencimientos y registra el hash SHA-256 encadenado en `registros_facturacion`.
   - Un trigger impide `UPDATE` y `DELETE` sobre facturas emitidas y sus líneas.

4. **Generación y Almacenamiento de PDF:**
   - Renderiza con `@react-pdf/renderer` usando la plantilla y logo del emisor.
   - Sube a Supabase Storage privado en `{organizacion_id}/{emisor_id}/{año}/{documento_id}.pdf` y sirve mediante URLs firmadas temporales.
