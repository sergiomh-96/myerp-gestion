# MyERP — Especificación funcional y técnica v1

Documento base para desarrollar MyERP con Google Antigravity. Recoge las decisiones tomadas, la arquitectura, el modelo de datos, los roles, las pantallas y la hoja de ruta por fases.

## 1. Resumen y decisiones tomadas

- **Producto:** ERP propio para una empresa de dispositivos domóticos. En el futuro podrá ofrecerse a otras empresas, así que se diseña multiempresa desde el principio.
- **Prioridad de plataforma:** escritorio primero. El móvil es una versión responsiva con la mayoría de funciones.
- **Stack:** Next.js (App Router) + TypeScript + Supabase (PostgreSQL, Auth, Storage, Edge Functions). Solo con conexión, sin modo offline.
- **Diseño:** similar a Holded: limpio, poca información por pantalla, listas claras y fichas con pestañas.
- **Volumen de referencia:** unos 100 clientes nuevos al mes, 200-300 artículos (ampliable) y unos 150 presupuestos o facturas al mes. Es un volumen bajo: no hace falta infraestructura compleja.
- **Artículos:** de compraventa o ensamblados (PCB, carcasas, etiquetas, packaging…), con variantes y escandallo.
- **Stock:** varios almacenes y trazabilidad completa.
- **Fiscalidad:** IVA, IRPF y recargo de equivalencia. Solo venta en España por ahora, con el modelo preparado para extranjero.
- **Emisores:** facturación como autónomo, con la posibilidad de añadir varias empresas o autónomos que facturen con otro nombre.
- **Integraciones:** Shopify, Gmail y Meta Ads.
- **Presupuestos:** varias versiones, partidas, descuento por línea. Sin firma electrónica.
- **Prioridad de módulos:** Clientes, Catálogo y productos, Administración y finanzas.

**Nota sobre la prioridad.** Administración y finanzas depende de las facturas, los cobros y los pagos. Por eso la fase 2 incluye presupuestos y facturas aunque Ventas no estuviera en la lista inicial: sin ellas no hay nada que administrar.

## 2. Principios de diseño

1. **Un solo flujo de documentos.** Presupuesto → Pedido → Albarán → Factura, con conversión en un clic y trazabilidad entre documentos.
2. **Poca información por pantalla.** Cada pantalla tiene una acción principal. Lo secundario va en pestañas, paneles laterales o secciones plegables.
3. **Escritorio primero, móvil responsivo.** Las tablas se convierten en tarjetas en móvil y el menú lateral en una barra inferior.
4. **Datos inmutables donde importa.** Facturas emitidas y movimientos de stock no se editan: se corrigen con documentos o movimientos nuevos.
5. **Cálculos en el servidor.** Totales, impuestos, costes de escandallo y existencias se calculan en la base de datos o en el servidor, nunca solo en el navegador.
6. **Módulos activables.** Cada módulo se puede encender o apagar por organización.

## 3. Arquitectura técnica

### 3.1 Capas

- **Frontend:** Next.js + TypeScript + Tailwind + shadcn/ui. TanStack Table para listas, React Hook Form + Zod para formularios y TanStack Query para datos.
- **Backend:** Supabase. PostgreSQL con Row Level Security, Auth, Storage para adjuntos y PDF, y Edge Functions para tareas y webhooks.
- **Lógica de negocio:** funciones SQL y server actions para operaciones críticas (emitir factura, mover stock, fabricar). Cada una se ejecuta en una sola transacción.
- **PDF:** generación en servidor con plantilla por emisor (logo, datos fiscales, pie legal).
- **Tareas programadas:** recordatorios de cobro, alertas de stock mínimo y sincronizaciones.
- **Estructura de repositorio:** una sola aplicación, organizada por módulos: `src/modules/<modulo>/{components,actions,queries,schemas}` y `supabase/migrations`. Los tipos de base de datos se generan automáticamente.

### 3.2 Multiempresa: organización y emisor

Son dos niveles distintos, y conviene separarlos desde el primer día:

- **Organización (tenant):** la cuenta de MyERP. Es el límite de seguridad: todas las tablas llevan `organizacion_id` y se protegen con RLS. Hoy habrá una sola; en el futuro, una por empresa cliente.
- **Emisor (entidad fiscal):** quien factura. Una organización puede tener varios emisores (autónomos o sociedades), cada uno con NIF, nombre fiscal, logo, IBAN, series de numeración, régimen fiscal y plantilla de documentos.

Reglas:

- Clientes, proveedores, artículos y almacenes pertenecen a la **organización** y se comparten entre emisores.
- Documentos de venta y compra, cobros, pagos y libros de IVA pertenecen a un **emisor**.
- Un usuario puede tener acceso a todos los emisores o solo a algunos.
- Cada emisor tiene su propia numeración correlativa por serie.

### 3.3 Seguridad

- Autenticación con Supabase Auth (email y contraseña, con 2FA opcional).
- Tabla de membresías: usuario + organización + rol + emisores permitidos.
- RLS en todas las tablas según `organizacion_id`; permisos por módulo y acción comprobados en servidor.
- Registro de auditoría de altas, cambios, emisiones y borrados lógicos.

## 4. Roles y permisos

- **Admin:** acceso total, configuración, usuarios, emisores, impuestos, series, integraciones y borrados.
- **Comercial:** clientes y contactos (propios o todos), presupuestos, pedidos de venta, consulta de catálogo, tarifas y stock disponible. No ve costes de compra ni márgenes salvo que se active. No emite facturas ni toca finanzas.
- **Administrativo:** facturas, cobros, pagos, compras y proveedores, gastos, tesorería, informes de IVA y exportación a gestoría. Ve costes y márgenes.
- **Producción:** escandallos (lectura), órdenes de fabricación, stock y movimientos entre almacenes, recepciones de compra, lotes y trazabilidad. No ve precios de venta ni datos de facturación.

Los permisos se definen como combinaciones de módulo × acción (ver, crear, editar, aprobar, borrar), de modo que más adelante se puedan crear roles personalizados sin cambiar el código.

## 5. Modelo de datos

Convenciones: claves `uuid`, todas las tablas con `organizacion_id`, `creado_en`, `actualizado_en`, `creado_por`. Borrado lógico (`eliminado_en`). Importes en `numeric(14,4)` y tipos fiscales en tablas de configuración.

### 5.1 Núcleo

- `organizaciones`, `miembros` (usuario, rol, emisores permitidos), `roles`, `permisos`.
- `emisores`: nif, nombre fiscal y comercial, dirección, régimen (autónomo o sociedad), IBAN, logo, plantilla de documento, indicadores de IRPF por defecto.
- `series_numeracion`: emisor, tipo de documento, prefijo, año, siguiente número.
- `impuestos`: IVA 21/10/4/0, recargo de equivalencia asociado a cada tipo de IVA, retenciones IRPF; configurables y con vigencia.
- `formas_pago` y `plazos_pago`.
- `adjuntos`, `notas`, `actividad` (línea de tiempo por entidad) y `auditoria`.

### 5.2 Clientes

- `clientes`: nombre o razón social, NIF/CIF, tipo (empresa o particular), email, teléfono, web, origen del cliente, estado, comercial asignado, notas.
- `clientes_contactos`: nombre, cargo, email, teléfono, contacto principal.
- `clientes_direcciones`: facturación y entrega, con país preparado desde el inicio.
- `clientes_condiciones`: forma y plazo de pago por defecto, tarifa, descuento general, **régimen fiscal** (IVA general, recargo de equivalencia, exento, con o sin IRPF), cuenta bancaria o mandato.
- Vista de cliente: resumen, documentos, cobros pendientes, actividad y archivos.

### 5.3 Catálogo y productos

- `articulos`: referencia, nombre, descripción, **tipo** (compraventa, ensamblado, materia prima o componente, servicio), categoría, unidad, tipo de IVA, activo, `controla_stock`, `traza` (ninguna, lote o número de serie).
- `articulos_atributos` y `articulos_variantes`: atributos como color, modelo, voltaje o versión de firmware; cada variante tiene su referencia (SKU), código de barras, precio y coste propios.
- `categorias` en árbol.
- `tarifas` y `tarifas_lineas`: tarifa general, por cliente o por volumen; descuentos por línea.
- `articulos_proveedores`: proveedor habitual, referencia del proveedor, coste, plazo de entrega y cantidad mínima.
- `articulos_imagenes` y `articulos_documentos` (fichas técnicas, manuales).

### 5.4 Escandallos (lista de materiales)

Un artículo ensamblado (o una variante) puede tener uno o varios escandallos. Un escandallo es una receta: qué componentes y qué cantidades hacen falta para fabricar una unidad.

- `escandallos`: artículo o variante fabricada, **versión**, estado (borrador, vigente, obsoleto), cantidad base, notas y fecha de vigencia. Solo hay un escandallo vigente por artículo y variante.
- `escandallo_lineas`: componente (artículo o variante), cantidad, unidad, **merma %**, opcional u obligatorio, y orden.
- **Multinivel:** un componente puede ser a su vez un ensamblado (por ejemplo, una PCB ensamblada que lleva sus propios componentes). El sistema explota el árbol completo.
- **Variantes:** una línea puede depender de la variante final (por ejemplo, carcasa blanca o negra según el color). La línea indica a qué variantes del producto final aplica.
- `escandallo_operaciones` (opcional): operaciones como montaje, programación de firmware, test o embalaje, con tiempo estimado y coste por hora.
- **Coste calculado:** coste de materiales por unidad (con mermas), más operaciones, más coste indirecto opcional. Se recalcula al cambiar el coste de un componente y se guarda como histórico.
- **Funciones clave:**
  - Explosión de materiales: dado un artículo y una cantidad, devuelve todos los componentes necesarios, con comparación contra el stock disponible.
  - "Dónde se usa": en qué escandallos se utiliza un componente.
  - Duplicar escandallo y crear nueva versión sin perder el historial.
  - Detección de ciclos (un artículo no puede contenerse a sí mismo).
  - Margen teórico: precio de venta frente a coste del escandallo.

### 5.5 Stock y trazabilidad

- `almacenes` y `ubicaciones` (zona, estantería, hueco). Tipos: normal, producción, tránsito, devoluciones.
- `movimientos_stock`: libro mayor **inmutable**. Cada movimiento tiene artículo o variante, almacén, ubicación, cantidad con signo, lote o número de serie, coste unitario, tipo (compra, venta, fabricación-consumo, fabricación-entrada, traspaso, ajuste, devolución), documento origen, usuario y fecha.
- `existencias`: vista o tabla derivada de los movimientos (físico, reservado, disponible, pendiente de recibir y pendiente de entregar).
- `lotes` y `series`: lote con proveedor, fecha de recepción, caducidad opcional; número de serie (o MAC) por dispositivo fabricado.
- `trazabilidad_consumos`: qué lotes de componentes se consumieron para fabricar cada lote o número de serie del producto final. Permite la **trazabilidad hacia atrás** (de un dispositivo a sus componentes y proveedores) y **hacia delante** (de un lote de PCB a los dispositivos y clientes afectados).
- `reservas`: stock reservado por pedido de venta o por orden de fabricación.
- `inventarios` y `inventarios_lineas`: recuento por almacén o ubicación, con diferencias y ajuste automático.
- Valoración por coste medio ponderado (opción de FIFO más adelante).

### 5.6 Producción

- `ordenes_fabricacion`: producto, variante, cantidad, escandallo y versión usados, almacén de materiales y de destino, estado (borrador, confirmada, en curso, terminada, cancelada), fechas, responsable.
- Al confirmar: reserva los componentes. Al iniciar o terminar: genera los movimientos de consumo y la entrada del producto terminado, con lote o números de serie.
- Consumo real con diferencias sobre el teórico (mermas reales).
- Comprobación de disponibilidad antes de confirmar y lista de componentes que faltan, con sugerencia de compra.

### 5.7 Ventas

Una tabla de documentos de venta con tipos y una conversión controlada entre ellos:

- `documentos_venta`: emisor, cliente, tipo (presupuesto, pedido, albarán, factura, rectificativa), serie, número, estado, fechas, divisa, forma de pago, observaciones, `documento_origen_id`, totales y desglose de impuestos.
- `documento_partidas`: **partidas** (capítulos) con título y subtotal.
- `documento_lineas`: partida, artículo o variante, descripción, cantidad, precio, **descuento por línea**, tipo de IVA, recargo de equivalencia, orden. Admite líneas de texto y líneas opcionales.
- **Versiones de presupuesto:** un presupuesto raíz con varias versiones (V1, V2, V3). Se pueden comparar, duplicar y marcar una como aceptada. Al convertir en pedido se usa la versión aceptada.
- **Estados del presupuesto:** borrador, enviado, aceptado, rechazado, caducado.
- **Conversión:** presupuesto → pedido → albarán → factura, total o parcial. Cada documento conserva la referencia al anterior.
- **Cálculo de impuestos por línea:** base − descuento → IVA → recargo de equivalencia (si el cliente lo tiene) → retención de IRPF (si aplica). Los redondeos y desgloses se hacen en el servidor y se prueban con tests.
- **Reserva de stock** al confirmar el pedido; salida de stock al emitir el albarán.

### 5.8 Facturación

- Estados: borrador, emitida, anulada por rectificativa. Una factura emitida **no se edita**.
- Numeración correlativa sin huecos por emisor y serie, asignada al emitir.
- Rectificativas (por sustitución o por diferencias) vinculadas a la factura original.
- Facturas recurrentes (opcional) y facturas simplificadas.
- Preparado para el sistema de facturación certificado: registro de cada factura con **huella (hash) encadenada** al registro anterior, fecha y hora de generación, código QR y exportación en formato **Facturae** o el que exija la normativa. Diseñarlo desde la fase 2 evita rehacer el módulo después.
- **Aviso de cumplimiento:** el calendario de Verifactu y de la factura electrónica B2B ha cambiado varias veces y la ley final aún está pendiente. Como además se plantea ofrecer MyERP a terceros, hay que revisar con la gestoría o un asesor las obligaciones del productor de software de facturación (por ejemplo, la declaración responsable) antes de comercializarlo.

### 5.9 Compras y proveedores

- `proveedores`: datos fiscales, contactos, condiciones de pago, divisa, plazo medio de entrega, valoración.
- Flujo: solicitud de compra → pedido de compra → recepción (albarán de entrada) → factura de proveedor → pago.
- Recepción con lote o número de serie y ubicación; actualiza el stock y el coste.
- Reposición sugerida a partir de stock mínimo, necesidades de órdenes de fabricación y pedidos pendientes.
- Facturas de proveedor con IVA soportado y retenciones, con adjunto en PDF.

### 5.10 Administración y finanzas

- `vencimientos`: cada factura de venta o de compra genera sus vencimientos según el plazo de pago.
- `cobros` y `pagos`: parciales o totales, por forma de pago (transferencia, tarjeta, domiciliación, efectivo, pasarela) y asociados a una cuenta bancaria.
- **Estados de cobro:** pendiente, parcial, cobrado, vencido, impagado. Recordatorios automáticos de cobro por email (con la plantilla por emisor).
- `cuentas_bancarias` y `movimientos_bancarios`: importación desde CSV o Norma 43 y conciliación con cobros y pagos, con sugerencias automáticas por importe y referencia.
- `gastos`: foto del ticket o factura, categoría, proveedor, IVA deducible y emisor al que se imputa.
- **Tesorería:** saldo actual por cuenta y previsión a 30, 60 y 90 días según vencimientos.
- **Fiscal:** libros de IVA repercutido y soportado por emisor y periodo, resumen para el 303 y datos para el 130. Es una ayuda para preparar y exportar a la gestoría, no sustituye su revisión.
- **Informes:** ventas, margen por producto, antigüedad de deuda, cobros y pagos, ranking de clientes y productos, valoración de stock.

### 5.11 Integraciones

- **Gmail:** conectar la cuenta con OAuth para enviar presupuestos, facturas y recordatorios desde el correo del usuario o del emisor, con PDF adjunto y registro del envío en la actividad del documento. Los correos recibidos pueden asociarse a un cliente por dirección.
- **Shopify:** recibir pedidos por webhook (crear o reutilizar cliente y crear pedido de venta), sincronizar catálogo y variantes, y enviar existencias disponibles a Shopify. Por definir qué es la fuente de verdad (ver preguntas abiertas).
- **Meta Ads:** importar leads de formularios como clientes potenciales y, más adelante, traer el gasto publicitario para medir coste por cliente captado.
- **API y webhooks propios:** exportación e importación CSV/XLSX para migrar datos iniciales.

## 6. Diseño de interfaz (estilo Holded)

### 6.1 Estructura general

- **Barra lateral izquierda:** Panel, Clientes, Catálogo, Ventas, Compras, Stock, Producción, Finanzas, Informes y Configuración. Se muestra según el rol y los módulos activos.
- **Selector de emisor** arriba a la izquierda: cambia el contexto para facturas, series y finanzas (con opción "todos" en informes).
- **Barra superior:** búsqueda global, botón "+ Nuevo" contextual y avatar.
- **Listas:** pocas columnas por defecto, filtros rápidos en la parte superior, estado con etiqueta de color, acciones por fila al pasar el ratón.
- **Fichas:** cabecera con datos clave y una acción principal, pestañas para el resto, panel lateral opcional para actividad y notas.
- **Editor de documentos:** a la izquierda el contenido (cliente, partidas y líneas), a la derecha el resumen de totales, impuestos y estado. Se sustituyen los campos avanzados por un bloque plegable "Más opciones".

### 6.2 Reglas para evitar exceso de información

- Máximo 6 columnas visibles por defecto en listas, con selector de columnas.
- Los campos avanzados (condiciones, notas internas, datos de envío) van plegados.
- Un único botón primario por pantalla.
- Los números importantes (total, pendiente de cobro, stock disponible) destacan; el resto en tono secundario.
- Estados vacíos con una explicación breve y una acción.

### 6.3 Adaptación a móvil

- Barra inferior con 4 accesos (Inicio, Ventas, Stock, Más) y botón de acción rápida.
- Listas en tarjetas, fichas con pestañas desplazables y formularios a una columna.
- Editor de líneas de documento optimizado: tocar una línea abre una hoja inferior con sus campos.
- Funciones móviles prioritarias: consultar clientes y stock, crear y enviar presupuestos, escanear códigos de barras con la cámara (recepciones, inventarios, traspasos), registrar cobros, fotografiar gastos, aprobar y marcar órdenes de fabricación.
- Funciones que quedan principalmente en escritorio: edición masiva de tarifas, escandallos complejos, conciliación bancaria, importaciones y configuración.

## 7. Hoja de ruta por fases

**Fase 0 — Fundación**

- Repositorio, CI, Supabase, migraciones y tipos generados.
- Autenticación, organizaciones, membresías, roles y permisos.
- Emisores, series, impuestos, formas de pago.
- Layout responsivo base, sistema de componentes y tablas reutilizables.
- *Aceptación:* un usuario Admin inicia sesión, crea dos emisores y un usuario Comercial con acceso limitado a un solo emisor.

**Fase 1 — Clientes y catálogo (prioridad)**

- Clientes, contactos, direcciones y condiciones.
- Artículos, categorías, variantes, tarifas y proveedores habituales.
- **Escandallos:** versiones, multinivel, merma, coste calculado y explosión de materiales.
- Importación CSV de clientes y artículos.
- *Aceptación:* se crea un dispositivo ensamblado con variantes, su escandallo de tres niveles y su coste calculado.

**Fase 2 — Ventas y administración (prioridad)**

- Presupuestos con versiones, partidas y descuentos por línea; PDF y envío por Gmail.
- Pedidos, albaranes y facturas con impuestos completos (IVA, recargo de equivalencia, IRPF).
- Facturas inmutables, rectificativas y registro encadenado.
- Vencimientos, cobros, estados de cobro y recordatorios.
- Gastos, cuentas bancarias, tesorería básica y libros de IVA.
- *Aceptación:* flujo completo presupuesto → factura → cobro, con totales validados por tests contra casos reales de la gestoría.

**Fase 3 — Stock y producción**

- Almacenes, ubicaciones, movimientos, existencias, reservas e inventarios.
- Lotes y números de serie con trazabilidad hacia atrás y hacia delante.
- Órdenes de fabricación con consumo de componentes.
- Escáner de códigos desde el móvil.
- *Aceptación:* se fabrica un lote, se entrega a un cliente y se puede consultar qué lote de cada componente lleva.

**Fase 4 — Compras y proveedores**

- Proveedores, pedidos de compra, recepciones y facturas de proveedor.
- Pagos, reposición sugerida y necesidades de las órdenes de fabricación.

**Fase 5 — Integraciones y cumplimiento**

- Shopify, Meta Ads, conciliación bancaria avanzada.
- Facturae/Verifactu según el calendario vigente.
- Informes avanzados y preparación para ofrecer MyERP a terceros (onboarding de organizaciones, facturación del servicio).

## 8. Plan de trabajo con Antigravity

1. **Antes de generar código:** guardar este documento en el repositorio (`/docs/especificacion.md`) y crear el esquema SQL del núcleo, de clientes y de catálogo. Los agentes deben partir del esquema, no inventarlo.
2. **Archivo de reglas del proyecto:** stack obligatorio, convenciones de nombres en español para el dominio, uso de Zod en cada formulario, prohibido calcular impuestos solo en cliente, RLS obligatorio en cada tabla nueva.
3. **Agentes por módulo:** un agente por módulo de cada fase desde el Manager, con contratos compartidos (tipos generados, componentes de tabla y formulario, funciones SQL).
4. **Tests obligatorios** en: cálculo de impuestos, numeración de series, explosión de escandallos, movimientos de stock y conversión entre documentos.
5. **Verificación visual:** cada pantalla se revisa en tamaño escritorio y móvil con el agente de navegador antes de darla por terminada.
6. **Revisión humana** de migraciones, políticas RLS y funciones que tocan dinero o stock antes de aplicarlas.
7. **Datos de prueba:** un script de semillas con emisores, clientes, artículos, escandallos y documentos realistas.

## 9. Puntos abiertos

1. **Shopify:** ¿es la fuente de verdad del catálogo o lo será MyERP? ¿Sincronizar solo pedidos y stock, o también precios y productos? ¿Un solo emisor factura los pedidos de Shopify?
2. **Meta Ads:** ¿solo importar leads, o también gasto y atribución?
3. **Escandallos:** ¿necesitas costes de mano de obra y operaciones desde el principio, o solo materiales?
4. **Trazabilidad:** ¿lote por componente, número de serie por dispositivo (o MAC), o ambos?
5. **Series de facturas:** ¿una serie por emisor y año, o varias por tipo (venta, rectificativa, simplificada)?
6. **Clientes entre emisores:** ¿se comparten siempre, o algún emisor necesita su propia cartera?
7. **IRPF en facturas:** ¿se aplica a todas las ventas o solo a ciertos clientes y servicios?
8. **Idioma y divisas:** ¿solo español y euros, o dejamos preparado el multidioma desde el principio?
9. **Hosting:** ¿Vercel + Supabase Cloud, o alojamiento propio?
10. **Nombre y marca:** ¿"MyERP" es el nombre definitivo para comercializarlo?
