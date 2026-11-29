---
name: edge-webhook-sync
description: Crea Supabase Edge Functions seguras e idempotentes para integrar canales externos (Shopify, Meta Ads, Gmail, pasarelas o banca).
---

# Procedimiento para Integraciones y Webhooks Externos

Al conectar servicios externos mediante `supabase/functions/`:

1. **Verificación Criptográfica:**
   - Verifica siempre la firma de autenticidad de la petición entrante (HMAC / firma del proveedor) antes de procesar el payload. Rechaza con HTTP `401` cualquier firma inválida.

2. **Idempotencia Garantizada:**
   - Registra el `evento_id` único del proveedor en la tabla `webhook_eventos` con restricción `UNIQUE(proveedor, evento_id)`.
   - Si el evento ya fue procesado con éxito, devuelve HTTP `200` inmediatamente sin duplicar pedidos, cobros ni movimientos.

3. **Tolerancia a Fallos y Auditoría:**
   - Guarda el payload recibido, `estado` (`pendiente`, `procesado`, `fallido`) y la traza de error para permitir reintentos seguros.
