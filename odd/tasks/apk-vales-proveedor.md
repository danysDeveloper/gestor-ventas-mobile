# Feature: Vales de proveedor y selector de productos inline en la APK

**Status:** done (2026-12-30)
**Risk:** normal
**Rollback:** Revertir los archivos fuente de esta tarea y la versión de `app.json`. No hay cambios
de esquema: la columna `suppliers.vales` (jsonb, default `[]`) ya está aplicada en Supabase por la
web (migración `0006_supplier_vales.sql`). Las APK anteriores ignoran la columna.

## Specs

S1. Proveedores en la app: al tocar un proveedor de la lista se abre su formulario de edición con
teléfono, contacto, correo, notas y sus vales (título + plantilla de texto). Se puede agregar y
quitar vales; un vale necesita título y texto o estar vacío. Guardar actualiza Supabase
(`suppliers.vales`, `phone`, etc.) y recarga la lista. El alta de proveedor nuevo también permite
agregar vales. Los vales sin título o sin texto se descartan al guardar.

S2. Dominio puro `core/vale.ts` igual que la web: `SupplierVale`, `VALE_FIELDS`, 17 variables
`{{clave}}`, claves desconocidas se dejan tal cual, `renderValeTemplate`, `normalizeSupplierVales`,
`formatValeMoney` («160 USD» / «10.50 USD»), `buildValesWhatsappUrl` (`https://wa.me/<dígitos>?text=...`,
varios vales separados por una línea en blanco, `null` si falta teléfono o texto).

S3. Selector múltiple de productos inline en el alta de pedido, en el lugar del botón «Agregar
productos» (sin botón ni modal): selector simple de proveedor («Todos los proveedores» + proveedores
con productos), buscador y lista con marca. Tocar un producto lo agrega al pedido al momento; los ya
agregados muestran «Ya agregado» y no se duplican.

S4. Botón «Cargar vale» en el alta de pedido (deshabilitado si ningún ítem tiene proveedor). Abre un
diálogo con el proveedor (selector si hay más de uno), avisos si no tiene teléfono o vales, casillas
si tiene 2 o más vales (un solo vale se marca solo) y un textarea grande editable por vale con la
plantilla ya rellenada con los datos automáticos del pedido: cliente, teléfono, dirección, producto,
precio proveedor (`supplierCost` × cantidad), precio gestor, comisión, total y tipo de pago USD.
Guarda un borrador: los textos sin editar se recalculan si cambia el pedido; los vacíos se
descartan; error si ninguno queda. El formulario muestra un resumen y «Quitar».

S5. Al crear el pedido se abre WhatsApp (`DeepLinks.open`) con el teléfono del proveedor y el texto
de los vales seleccionados. Los datos del vale no se guardan en la base.

S6. `app.json`: versión `1.1.2`, versionCode `4`. Tests nuevos en `core/vale.test.ts` y
`orders/order-form.test.ts`; `npm test` y `npm run typecheck` en verde.

## Tasks

- [x] T1 -> S2: `core/vale.ts` + `core/vale.test.ts`.
- [x] T2 -> S1: `directory.service.ts` (vales y edición de proveedor), `directory-form.ts` y
  `directory.ts` (tocar proveedor para editar).
- [x] T3 -> S3/S4/S5: `product-picker.ts` inline, `vale-dialog.ts`, `order-form.ts`.
- [x] T4 -> S6: tests, `app.json`, `README.md`, checks.

## Log

L1. «bien ahora quiero todos esos cambios que hicimos, en la apk movil» (tras los cambios de la
web: vales de proveedor, diálogo del vale con textarea editable, envío por WhatsApp, selector
inline de productos y selector de proveedor para filtrar productos).

L2. Ruta ODD Large (varias piezas, cruza sesiones). Se replica el comportamiento web en
`C:\Users\DanysDev\projects\gestor-ventas-mobile` sin tocar la web ni Supabase. Sin commit ni push.

L3. Decisiones: los vales viven en `suppliers.vales` (ya en Supabase); la app edita proveedor al
tocar su fila; `DeepLinks.open` abre WhatsApp; el selector de productos se queda en
`orders/product-picker.ts` pero inline (sin modal ni botón); el diálogo del vale es
`orders/vale-dialog.ts`. `FormField` gana `lines` para el textarea grande.

L4. Verificación: `npm run typecheck` exit 0; `npm test` → 38 archivos / 170 tests PASS (nuevos:
`core/vale.test.ts` 7, `directory-form.test.ts` 3, `directory.test.ts` 1, `order-form.test.ts` 9);
`git diff --check` exit 0. APK preview EAS build `6a1827ae`, versión `1.1.2`, versionCode `4`,
FINISHED: <https://expo.dev/accounts/danysdeveloper/projects/gestor-ventas-mobile/builds/6a1827ae-7305-4ab4-8f5c-4fcbab5767ab>.
No revisado visualmente en un teléfono.
