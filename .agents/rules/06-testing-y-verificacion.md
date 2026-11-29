# Reglas de Testing, Verificación y Revisión Humana

1. **Tests Obligatorios por Área Crítica:**
   - Cálculo de impuestos (SQL y réplica TS contra los mismos fixtures).
   - Numeración correlativa de series (concurrencia y ausencia de huecos).
   - Explosión de escandallos multinivel, mermas y detección de ciclos.
   - Movimientos de stock inmutables, coste medio y trazabilidad.
   - Conversión encadenada y parcial entre documentos.

2. **Cobertura RLS con pgTAP:**
   - Toda tabla nueva con RLS debe tener tests pgTAP en `supabase/tests/` verificando tanto acceso permitido como acceso denegado (otra organización, emisor no autorizado, rol sin permiso).

3. **Verificación Visual:**
   - Cada pantalla nueva se verifica visualmente en escritorio (`1440px`) y móvil (`390px`) antes de darla por terminada.

4. **Revisión Humana Obligatoria:**
   - Antes de aplicar cambios en producción o dar por cerrada una fase, señalar explícitamente al usuario las migraciones SQL, políticas RLS y funciones que tocan dinero o stock para su revisión.
