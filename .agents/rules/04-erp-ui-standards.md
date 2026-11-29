# Estándares de Interfaz de Usuario (UI/UX tipo Holded)

1. **Simplicidad y Jerarquía Visual:**
   - Un único botón primario por pantalla.
   - Máximo 6 columnas visibles por defecto en listados (con selector de columnas opcionales).
   - Campos avanzados (condiciones, notas internas, envío) dentro de un bloque plegable "Más opciones".
   - Estados vacíos (`EmptyState`) con explicación breve y acción directa.

2. **Alineación Tipográfica Numérica:**
   - Aplicar obligatoriamente `tabular-nums` de Tailwind CSS en todas las columnas, celdas, KPIs y resúmenes que muestren importes, porcentajes, cantidades o totales.

3. **Patrones de Navegación y Formularios:**
   - Componentes estandarizados sobre `shadcn/ui`, `TanStack Table` y `React Hook Form`.
   - **Entidades ligeras** (emisores, series, impuestos, formas de pago, contactos, categorías, cuentas bancarias, almacenes): en paneles laterales deslizables (`FormSheet`).
   - **Documentos complejos** (presupuestos, pedidos, albaranes, facturas, escandallos complejos): en vistas dedicadas de pantalla completa.

4. **Escritorio Primero, Móvil Responsivo:**
   - En móvil (`< 768px`), las tablas se renderizan como tarjetas, el menú lateral se sustituye por barra inferior (`MobileBottomNav`) y los formularios pasan a una columna.

5. **Estados Visuales Claros:**
   - Todo documento, vencimiento y entidad con estado usa `StatusBadge` con variantes semánticas consistentes.
