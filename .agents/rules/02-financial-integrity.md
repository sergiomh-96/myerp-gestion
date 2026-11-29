# Reglas de Integridad Financiera, Stock y Cumplimiento Fiscal

1. **Cero Aritmética en Coma Flotante (`float`):**
   - Prohibido realizar cálculos monetarios, de impuestos o de stock utilizando el tipo `number` nativo de JavaScript con operaciones aritméticas directas (`+`, `-`, `*`, `/`).
   - En PostgreSQL: `numeric(14,4)` para precios unitarios, costes y cantidades; `numeric(14,2)` para bases imponibles, cuotas de impuestos y totales de documento.
   - En TypeScript: utilizar `decimal.js` vía `src/lib/math/` para cualquier cálculo antes de renderizar o enviar.
   - La fuente de verdad de totales, impuestos, costes de escandallo y existencias es siempre PostgreSQL / servidor, nunca el navegador.

2. **Inmutabilidad de Documentos Emitidos y Movimientos de Stock:**
   - Los documentos en estado `borrador` pueden editarse o eliminarse.
   - Una vez que una factura pasa a estado `emitida`, **queda estrictamente prohibido modificar o eliminar** sus líneas, importes, fecha o datos fiscales (en aplicación y mediante trigger en PostgreSQL).
   - Toda corrección de una factura emitida se realiza mediante **factura rectificativa** vinculada a la original.
   - Los `movimientos_stock` son un libro mayor inmutable (solo inserción); cualquier corrección es un nuevo movimiento de ajuste o devolución.
   - Las series de facturación mantienen numeración correlativa sin huecos (`SELECT ... FOR UPDATE`) y las facturas emitidas almacenan hash SHA-256 encadenado.

3. **Transacciones Atómicas en Operaciones Compuestas:**
   - Toda operación que afecte a múltiples entidades (emitir factura, mover stock, confirmar/terminar fabricación, crear organización) debe ejecutarse de forma atómica dentro de una función RPC de PostgreSQL, nunca mediante llamadas secuenciales independientes desde Next.js.
