# Feature: Altas desde el teléfono (producto, pedido, cliente, proveedor, canal, estafador y gasto)

**Status:** complete (2026-12-28)
**Risk:** normal
**Rollback:** revertir los archivos de esta fase; no hay cambios de esquema ni de datos existentes. Las altas crean filas nuevas en Supabase.

## Specs

S1. Cada lista tiene un botón «+ Nuevo» en su cabecera que abre un formulario en la misma pantalla.
Acceptance: test de `Products` que pulsa `new-product` y ve «Nuevo producto».

S2. Producto: nombre, descripción, precio, stock, costo del proveedor, comisión (porcentaje o monto fijo), estado, proveedor y canales. El SKU lo genera la base de datos. Las fotos se agregan en la web.
Acceptance: `toProductRow` no envía `sku`; test del mapeo.

S3. Pedido: cliente de la lista o nombre libre con teléfono, canal, notas e ítems (producto, cantidad, precio). La comisión de cada línea se calcula con `calculateLineCommission` y el total del pedido es el subtotal.
Acceptance: test de `computeOrderTotals` y `calculateLineCommission`.

S4. Cliente, proveedor y canal: nombre obligatorio y datos de contacto opcionales.
Acceptance: el formulario no envía sin nombre.

S5. Estafador: nombre y al menos un teléfono válido; los teléfonos se normalizan antes de guardar.
Acceptance: el formulario muestra «Escribe al menos un teléfono».

S6. Gasto: categoría, monto, moneda (USD o CUP), descripción y fecha (hoy por defecto).
Acceptance: el formulario no envía sin categoría ni monto.

S7. Las altas necesitan red: sin conexión el formulario muestra «Necesitas conexión para crear» y no guarda.
Acceptance: revisión manual sin red.

## Tasks

- [x] T1 -> S2/S3: `core/commission.ts`, `ProductInput`/`toProductRow`, `OrderInput`/`computeOrderTotals`.
- [x] T2 -> S1: componentes `form-field`, `choice-field`, `form-actions`.
- [x] T3 -> S2: `catalog/product-form.ts` y `CatalogService.create`.
- [x] T4 -> S3: `orders/order-form.ts` y `OrdersService.create`.
- [x] T5 -> S4: `directory/customer-form.ts`, `directory/directory-form.ts` y sus `create`.
- [x] T6 -> S5: `scammers/scammer-form.ts` y `ScammerService.create`.
- [x] T7 -> S6: `finance/expense-form.ts` y `FinanceService.createExpense`.
- [x] T8 -> S7: revisión en el teléfono con red y sin red.

## Log

L1. «Mejoro muchisimo, lo unico que no veo es que pueda crear producto, pedido y las demas cosas que se crean en la web, entiendes?»

L2. Alcance: las altas de las tablas que la app ya muestra. Quedan fuera las ofertas mayoristas, las reservas de importación y la liquidación de comisiones, que necesitan formularios con tramos y siguen en la web.

L3. Las altas escriben directo en Supabase (no en la cola offline): crear necesita red y el servidor genera el SKU y los identificadores. Tras guardar, la fila nueva se copia a SQLite para que la lista la muestre al momento.

L4. Las fotos del producto no se suben desde el teléfono: el paquete de imágenes del sistema no está instalado. El formulario lo dice y las fotos se agregan en la web.

L5. Evidencia: `npm run typecheck` exit 0; `npm test` 25 archivos, 88 tests PASS (nuevos: `core/create.test.ts`, `catalog/product-form.test.ts`, `orders/order-form.test.ts`). No se vio ninguna pantalla en el teléfono: T8 sigue pendiente de la revisión visual del usuario.

L6 (2026-12-28, usuario): probó los formularios de alta en el teléfono con red y sin red y confirmó que están bien. T8 cerrada. Evidencia local: `npm run typecheck` exit 0; `npm test` 25 archivos / 88 tests PASS.
