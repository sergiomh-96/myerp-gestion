# ADR-0001: Decisiones base de arquitectura

- **Fecha:** 2026-11-29
- **Estado:** Aceptado

## Decisiones
1. **Idioma de nombres:** Dominio en español (`snake_case` en BD: `organizacion_id`, `clientes`, `creado_en`, `eliminado_en`, `documento_origen_id`). Código técnico en inglés (`camelCase`/`PascalCase`: `DataTable`, `useDebounce`, `ActionResult`).
2. **Estructura de carpetas:** Modular por dominio en `src/modules/<modulo>/{actions,queries,schemas,components}` con infraestructura compartida en `src/lib/` y `src/components/`.
3. **Precisión numérica:** `numeric(14,4)` para precios unitarios, costes y cantidades; `numeric(14,2)` para bases imponibles, cuotas de impuestos y totales de documento. En TypeScript se usa `decimal.js`.
4. **Motor de cálculo fiscal:** PostgreSQL (`fn_calcular_documento`) es la fuente de verdad al guardar y emitir; existe una réplica en `src/lib/math/` con `decimal.js` para vista previa en editor. Ambos se validan contra los mismos fixtures compartidos.
5. **Aislamiento de costes/importes por rol:** Dado que RLS filtra filas y no columnas, los datos sensibles por rol (costes de compra en `articulos_costes`, importes de documentos) se segregan en tablas dedicadas con sus propias políticas RLS.
6. **Contabilidad PGC:** El modelo de documentos y tesorería guarda trazabilidad de origen (`origen_tipo`, `origen_id`) y desgloses fiscales desde la Fase 2; el motor de asientos automáticos se implementa en la Fase 6.
7. **Gobernanza:** Las reglas y skills viven en `.agents/rules/` y `.agents/skills/` para descubrimiento automático en Antigravity.
