---
name: accounting-pgc-engine
description: "[FASE 6 — NO USAR ANTES DE FASE 6] Traduce eventos operativos del ERP en asientos contables automáticos de partida doble según el Plan General Contable (PGC) español."
---

# Motor de Contabilidad Automática (PGC Español — Fase 6)

> **Nota:** Esta skill está reservada para la Fase 6. En Fases 0–5 solo se preserva la trazabilidad de origen (`origen_tipo`, `origen_id`) y los desgloses fiscales en los documentos.

Al implementar automatizaciones contables en la Fase 6:

1. **Principio de Partida Doble:**
   - Todo asiento (`asientos`) compuesto por apuntes (`apuntes`) debe cumplir estrictamente `SUM(debe) = SUM(haber)` usando aritmética decimal exacta y validado mediante trigger diferido en PostgreSQL.

2. **Mapeo Estándar de Cuentas PGC:**
   - **Facturas emitidas (Ventas):** Cargo a `430` (Clientes) por el total; Abono a `700`/`705` (Ventas / Servicios) por base imponible; Abono a `477` (HP, IVA repercutido) por cuota de IVA.
   - **Facturas recibidas (Compras/Gastos):** Cargo a `600`/`62x` por base imponible; Cargo a `472` (HP, IVA soportado) por IVA deducible; Abono a `400`/`410` (Proveedores / Acreedores) por el total.
   - **Cobros y Pagos:** Contrapartida contra `572` (Bancos) o `570` (Caja).

3. **Trazabilidad:**
   - Vincular cada asiento con `origen_tipo` y `origen_id` hacia su factura, gasto o movimiento bancario.
