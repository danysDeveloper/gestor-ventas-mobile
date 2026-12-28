# Feature: Rediseño móvil con paridad de sistema (fase 6 móvil)

**Status:** in progress
**Risk:** normal
**Rollback:** revertir los commits de esta fase; no hay cambios de esquema ni de datos.

## Specs

S1. Navegación de 5 destinos fijos: Inicio, Pedidos, Productos, Mayoristas, Más.
Acceptance: el tab bar muestra los 5 con etiqueta y estado activo; `Inicio` es la pantalla inicial.

S2. Inicio muestra KPIs del mes: ventas, pedidos, comisiones y ofertas activas, y una lista `Requiere atención` con pedidos pendientes, stock bajo y cambios sin enviar.
Acceptance: test de `summarize()` con pedidos de otro mes y cancelados; la UI muestra `Ventas del mes`.

S3. Listas con buscador y filtros por chips: Productos (estado), Pedidos (estado), Mayoristas (tipo), Clientes y Directorio.
Acceptance: tests de pantalla que escriben en el buscador y pulsan un chip.

S4. Estado vacío, error y red: cada pantalla distingue `sin resultados` de `no hay datos`, y la cabecera muestra `Sin conexión` y `N sin enviar`.
Acceptance: tests de `app.test.ts` y de cada lista.

S5. Más reúne Clientes, Proveedores, Canales, Estafadores, Comisiones y Finanzas, y el botón Salir.
Acceptance: test que abre `Más` y ve las filas.

S6. Estilo único: fondo `#f4efe9`, tarjetas `#fffaf6`, primario `#9d3b2d`, texto `#26201c`, texto suave `#6b615c`, borde `#e7ddd4`, radios 12–18.
Acceptance: revisión visual en el teléfono (pendiente).

## Tasks

- [x] T1 -> S6: componentes de UI `stat-card`, `status-pill`, `filter-chips`, `empty-state`.
- [x] T2 -> S1: shell con 5 pestañas y pantalla `Más`.
- [x] T3 -> S2: `core/dashboard.ts` + servicio + pantalla Inicio.
- [x] T4 -> S3: buscador y chips en Productos, Pedidos y Mayoristas.
- [x] T5 -> S5: Clientes (réplica local) y Directorio (proveedores y canales desde Supabase).
- [x] T6 -> S5: Comisiones y Finanzas de solo lectura, desde Supabase.
- [x] T8 -> S5: botón «‹ Más» en la cabecera de las pantallas de Más (antes no se podía volver).
- [x] T9 -> S6: espacios y toques de 44 puntos (chips, pestañas, acciones).
- [ ] T7 -> S6: revisión visual en el teléfono y ajustes de espacio.

## Log

L1. «Estoy probando la apk y esta demasiado simple, yo busco que la apk sea como el sistema pero en version apk... estudiate las mejores apk mobiles de ese tipo de nicho y trata de tomar las mejores ideas... usa find-skills y busca las mejores skills que te ayuden a crear ese diseño UX/UI.»

L2. Skills encontradas (`npx skills find`): `ceorkm/mobile-app-ui-design` 16.4K instalaciones (766 estrellas), `vercel-labs/agent-skills@web-design-guidelines` 1M, `anthropics/skills@frontend-design` 1.3M. No se instala ninguna sin confirmación; se leyó la guía pública de la primera.

L3. Patrones de referencia (Material 3 nav bar 3–5 destinos, Square, Loyverse, Shopify POS, Odoo offline): 5 pestañas fijas, 2×2 de KPIs, filas compactas con estado en texto, chips de filtro, aviso de sincronización visible.

L4. Comisiones y Finanzas quedan fuera de esta fase: en la web dependen de `commission` y `finance` con liquidaciones y gastos. Se enlazan desde `Más` cuando se implementen.

L5. Las tres skills de diseño se instalaron a mano en `.claude/skills` (mobile-app-ui-design, frontend-design, web-design-guidelines): `npx skills add` se queda esperando en la confirmación y no escribe el `skills-lock.json`. Revisar y volver a instalarlas con el CLI cuando haga falta que se actualicen.

L6. Comisiones y Finanzas leen de Supabase, no de la réplica: sin red muestran su error con Reintentar. La liquidación y el alta de gastos siguen en la web (solo lectura en el teléfono). Los totales van siempre separados por moneda, USD y CUP, sin convertir.

L7. La cabecera vuelve a `Más` con «‹ Más» y el tab bar queda visible dentro de Clientes, Proveedores, Canales, Comisiones y Finanzas; antes el tab bar se ocultaba y no había forma de salir de esas pantallas.

L8. Carga unificada: `ui/loading-state.ts` (`app-loading-state`) centra una rueda de 36 puntos color acento dentro de un círculo de 72 y debajo «Cargando…». Reemplaza el `activity-indicator` suelto (20 puntos, pegado arriba a la izquierda) en las 13 pantallas y en el arranque de `app.ts`. Las pantallas nuevas no tenían `.spinner`: el centrado sale del `flex: 1` más `min-height: 220` del componente.
