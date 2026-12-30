# Feature: Paridad de productos en la APK (orden, estados, anuncio y descarga)

**Status:** done (2026-12-29)
**Risk:** critical
**Rollback:** Mientras no se instale la APK nueva: revertir los archivos fuente de esta tarea,
quitar `@ng-native/expo`, `expo-clipboard` y `expo-media-library` de `package.json` y
`package-lock.json`, y quitar el plugin y el cambio de versión de `app.json`. No hay cambios de
esquema en Supabase ni en SQLite (`mutations.kind` ya existe). Una vez instalada la APK nueva,
volver a la APK anterior (versionCode 1) es riesgoso si quedan mutaciones `product_status` sin
enviar: el código anterior de `SqliteStore.pendingMutations()` fuerza `kind: 'order_status'` y las
enviaría a `orders`. Antes de degradar hay que sincronizar con red hasta que la cabecera no muestre
«N sin enviar» (o borrar los datos de la app, perdiendo la copia local). Los cambios de estado ya
enviados viven en Supabase y se corrigen desde la web o la app.

## Intent

Llevar a la APK `gestor-ventas-mobile` la paridad con los cambios recientes de productos de la web:
ordenar por fecha de creación (más reciente primero), estados con colores legibles (Publicado
verde, Borrador rojo, Pausado azul), poder cambiar el estado desde la app (también sin conexión,
con cola de envío como los pedidos) y añadir el diálogo «Anuncio para Revolico» (copiar título,
precio y descripción) con descarga de imágenes.

El trabajo se hace en `C:\Users\DanysDev\projects\gestor-ventas-mobile` (Angular 22 + Angular
Native 0.34.1 sobre Expo SDK 58, sin DOM ni WebView). La web y Supabase no se tocan. Al final se
compila una APK preview con EAS; no se hace commit ni push.

Decisiones del usuario (2026-12-29):

- Entrega: código + APK preview con EAS; sin commit ni push salvo petición posterior.
- Descarga de imágenes en Android: guardar en la galería, en un álbum «Gestor de Ventas».
- Cambio de estado y acciones de anuncio/descarga: en la lista y en el detalle. El cambio de estado
  funciona sin conexión con cola de envío como los pedidos.

## Approaches

### A. Servicios oficiales de Angular Native/Expo + cola existente (elegida)

Usar `@ng-native/expo` con los módulos oficiales de Expo: `expo-clipboard` para copiar campos del
anuncio y `expo-media-library` para guardar imágenes en la galería. El selector de estado usa
`Dialogs.choose` de `@ng-native/device` (action sheet en iOS, diálogo de filas en Android, con
cancelación). La publicación se muestra en un `<modal>` nativo. La cola offline de SQLite ya
existente se amplía con el tipo `product_status`. La APK se compila en la nube con EAS (perfil
`preview`).

Es la vía sensata porque el proyecto ya usa módulos oficiales de Expo (`expo-file-system`,
`expo-sqlite`) y servicios de `@ng-native/device`; no hay que escribir código nativo propio, los
permisos los declara el plugin de `expo-media-library` en el prebuild de EAS y todo funciona sin
DOM.

### B. Menú de compartir para las imágenes (descartada)

Usar `Sharing` de `@ng-native/device` para compartir las fotos. En Android `Sharing` pliega `url`
en `message` y no adjunta archivos, así que no sirve para enviar imágenes. Además el usuario eligió
guardar en la galería en un álbum «Gestor de Ventas».

### C. Selector de estado propio en pantalla (descartada)

Un modal o chips propios para elegir el estado. Funciona, pero añade código y deja fuera el diálogo
nativo de cada plataforma que `Dialogs.choose` ya resuelve con accesibilidad y cancelación.

## Goals

- G1. La lista de productos se ve igual que la web en lo esencial: el producto más reciente
  primero y estados legibles por color y texto.
- G2. El usuario puede cambiar el estado de un producto desde la lista y desde el detalle, con o
  sin conexión, y el cambio se sincroniza solo al volver la red.
- G3. El usuario puede abrir «Anuncio para Revolico» y copiar título, precio y descripción con los
  mismos textos y formato que la web.
- G4. El usuario puede descargar las imágenes de un producto a la galería del teléfono, con los
  nombres `SKU-1.jpg`, `SKU-2.png`…, dentro de un álbum «Gestor de Ventas».
- G5. Se entrega una APK preview nueva (versionCode 2) compilada con EAS, sin commit ni push.

## Non-goals

- Subir, editar o borrar fotos de producto desde el teléfono (sigue solo en la web).
- Publicar automáticamente en Revolico: la publicación sigue siendo manual; la app solo copia los
  campos.
- Compartir imágenes por el menú de compartir de Android (el usuario eligió galería).
- Restringir transiciones de estado de producto: se permite cualquiera de los tres estados, como
  en la web.
- Tocar la web, Supabase, el bucket `product-images` o las políticas RLS.
- Hacer commit o push en `gestor-ventas-mobile`, ni tocar `.claude/skills/` (untracked).
- Cambiar el orden por nombre de `CatalogService.list()`, que usa el formulario de pedidos.
- Rediseñar otras pantallas o componentes más allá de alinear los tonos verdes/rojos de
  `StatusPill` con la paleta web.

## Anti-goals

- Que tocar la píldora de estado abra el detalle, o que tocar la tarjeta abra el selector.
- Que una sincronización posterior pise un cambio de estado local aún no enviado.
- Que la descarga guarde archivos con el nombre interno del bucket en vez de `SKU-n.ext`.
- Que los textos, formato de precio o nombres de archivo del anuncio difieran de la web.
- Que un estado dependa solo del color: la píldora siempre lleva texto.
- Romper el orden por nombre que espera el formulario de pedidos u otras pantallas.
- Dejar credenciales, tokens o la anon key en el código, los documentos o los logs.

## Constraints

- Stack: Angular 22 (signals, zoneless, AOT) + Angular Native 0.34.1 + Expo SDK 58 / React Native
  0.88.2. Sin DOM, JSX ni WebView; elementos nativos en minúsculas importados de
  `@ng-native/components`; sin backticks dentro de templates inline.
- Tests en Node con `@ng-native/testing` (`vitest run --project node`); `npm test` y
  `npm run typecheck` son las comprobaciones base.
- El repo móvil está en la rama `fase-5-mayoristas-estafadores`, HEAD `808216d`; el único cambio
  local es `.claude/skills/` untracked y debe quedar intacto.
- `/android` e `/ios` están gitignored: el build de EAS genera el proyecto nativo con prebuild a
  partir de `app.json` y sus plugins (las dependencias nativas nuevas entran por autolinking).
- No hay `ANDROID_HOME`/`ANDROID_SDK_ROOT` locales; EAS CLI 28.5.0 está logueado como
  `danysdeveloper` y compila en la nube con el perfil `preview` (APK, distribución interna).
- Backend compartido Supabase con RLS: el cambio de estado se hace con la sesión del usuario, como
  los pedidos y la web, y solo sobre productos con `deleted_at is null`.
- Las imágenes viven en el bucket privado `product-images`; se accede con URLs firmadas de 1 hora
  o con la caché local del teléfono.
- La descarga a galería puede pedir permiso de escritura en Android viejo; `MediaLibrary.save()`
  lo pide y devuelve `null` si se rechaza. En Android moderno no hace falta permiso runtime.
- Nunca exponer PAT, JWT, contraseñas, tokens ni la anon key completa.

## Design

### 1. Orden: más reciente primero

- `Products.filtered` (computed de `src/app/catalog/products.ts`) ordena una copia de
  `products()` por `Date.parse(b.createdAt) - Date.parse(a.createdAt)` antes de aplicar búsqueda y
  filtro, igual que `products.component.ts` de la web.
- `CatalogService.list()` no cambia: sigue ordenando por nombre para el formulario de pedidos.

### 2. Colores y tonos de estado

- `src/app/ui/status-pill.ts`: añadir el tono `info` y alinear `success` y `danger` con la paleta
  web (todos con contraste AA y texto siempre visible):
  - `success` (Publicado): texto `#21763c` sobre `#ddf4e1`.
  - `danger` (Borrador): texto `#be2323` sobre `#ffe6e3`.
  - `info` (Pausado): texto `#1a609e` sobre `#deefff`.
  - `neutral`, `primary` y `warning` quedan igual.
- Mapeo único en `src/app/catalog/product-status.ts`: `published → success`, `draft → danger`,
  `paused → info`, usado por lista y detalle. `PRODUCT_STATUSES` en orden de la web: `draft`,
  `published`, `paused`.
- La lista deja de usar `warning` para Pausado y `neutral` para Borrador.

### 3. Cambio de estado desde lista y detalle (con cola offline)

**Servicio y cola**

- `PendingMutation` en `src/app/core/offline/local-store.ts` pasa a unión discriminada por `kind`:
  `order_status` con `{ orderId, status: OrderStatus }` y `product_status` con
  `{ productId, status: ProductStatus }`. Se añade `PendingMutationInput` (sin `id`, `createdAt`
  ni `tries`) y `enqueue(input, createdAt)` recibe un único objeto discriminado.
- `LocalStore` añade `updateProductStatus(id, status, updatedAt)`.
- `SqliteStore`:
  - `updateProductStatus` lee la fila, actualiza `status` y `updated_at` y la guarda con el mismo
    `upsert` (gana la fila más nueva).
  - `pendingMutations()` deja de forzar `kind: 'order_status'` y devuelve el `kind` real guardado;
    ignora filas con un `kind` desconocido.
- `OrdersService.updateStatus` se adapta a la nueva firma de `enqueue`, sin cambiar su
  comportamiento.
- `CatalogService.updateStatus(id, status)`: escribe primero en SQLite
  (`local.updateProductStatus`), encola `{ kind: 'product_status', data: { productId: id, status } }`
  y llama a `sync.flush()`. Funciona sin red: la mutación queda en SQLite y el contador «N sin
  enviar» la incluye.
- `SyncService.pull()`: no pisa productos con mutación `product_status` pendiente (se filtran por
  `productId` antes de `putProducts`), igual que ya hace con los pedidos.
- `SyncService.flush()`: despacha según `kind`:
  - `order_status`: igual que hoy (`orders.update({ status, updated_at }).eq('id', orderId)`).
  - `product_status`: `products.update({ status, updated_at }).eq('id', productId).is('deleted_at', null)`.
  - Si falla, suma un intento y corta el lote; tras 5 intentos deja de reintentar, como hoy.

**Selector nativo**

- Helper `chooseProductStatus(dialogs, product)` en `src/app/catalog/product-status.ts`:
  `Dialogs.choose('Cambiar estado de ' + product.name, [Borrador, Publicado, Pausado, Cancelar])`
  con la opción Cancelar marcada como `cancel` (en Android son 4 opciones → diálogo de filas con
  Cancelar como botón; en iOS action sheet).
- Cancelar o elegir el estado actual devuelve `null` y no guarda nada. Cualquier otro estado se
  guarda (sin transiciones restringidas, como la web).
- Mientras hay una actualización en curso se ignoran toques repetidos.

**Lista (`src/app/catalog/products.ts`)**

- La tarjeta deja de ser un único `pressable`: pasa a ser un `<view class="row">` con:
  - zona principal `pressable` (`testID="product-{id}"`, conserva el `select`) que abre el detalle;
  - fila inferior con la píldora de estado como `pressable` propio
    (`testID="product-status-{id}"`, etiqueta accesible «Cambiar estado de {nombre}»), la píldora de
    stock bajo si aplica, y los botones «Anuncio» (`testID="product-publication-{id}"`) y
    «Descargar» (`testID="product-download-{id}"`, cambia a «Descargando…» y se deshabilita).
  - Sin pressables anidados, para que un toque no dispare dos acciones.
- Al elegir un estado nuevo: `catalog.updateStatus`, se actualiza la píldora en la lista sin
  recargar y se muestra el aviso «Estado actualizado». Si falla: aviso «No se pudo actualizar el
  estado».
- El aviso de la lista (`notice`) se muestra en una línea fija debajo de los filtros, fuera del
  `scroll-view`, para que siga visible aunque la lista esté desplazada.

**Detalle (`src/app/catalog/product-detail.ts`)**

- El estado de texto plano se sustituye por `app-status-pill` con el tono del mapeo y envuelto en
  un `pressable` (`testID="detail-status"`) que abre el mismo selector.
- Se añade una sección de acciones con «Anuncio para Revolico» (`testID="detail-publication"`) y
  «Descargar imágenes» (`testID="detail-download"`, cambia a «Descargando…» y se deshabilita), y
  debajo el aviso `notice` (`testID="detail-notice"`).
- Tras guardar el estado se actualiza el detalle en memoria (mismo `product` con el nuevo
  `status`) y se muestra «Estado actualizado»; en fallo, «No se pudo actualizar el estado».

**Feedback**

- Avisos inline con texto (funcionan igual en Android e iOS; no se usan toasts nativos porque
  `Dialogs.notify` no existe en iOS). Textos de éxito/error de estado tomados de la web.

### 4. Diálogo «Anuncio para Revolico»

- Lógica pura en `src/app/core/product-publication.ts`, copiada de la web:
  - `formatPublicationPrice(price)`: entero sin decimales (`1450`) o con centavos a 2
    (`1450.50`).
  - `buildProductPublication(product)`: `title = name`, `price = formatPublicationPrice(price)`,
    `description = description ?? ''`.
  - `publicationImageFileName(sku, path, index)`: base del SKU saneada
    (`[^A-Za-z0-9_-]+ → -`, recorta guiones, vacío → `producto`), `-{index + 1}` y extensión segura
    en minúsculas de 1–5 caracteres alfanuméricos o `jpg` por defecto (`SKU-1.jpg`, `SKU-2.png`).
- Componente `src/app/catalog/product-publication-dialog.ts` (`app-product-publication-dialog`):
  - Entradas `product`, salida `closed`. Se renderiza dentro de un `<modal>` nativo con
    `(requestClose)="closed.emit()"`, `SafeAreaProvider [reportInsets]="false"` y `SafeAreaView`
    (el modal es una ventana aparte y no recibe el safe area de la app).
  - Cabecera «Anuncio para Revolico» y botón «Cerrar».
  - Introducción exacta: «Copia cada campo y selecciona USD en Revolico. La publicación es
    manual.».
  - Campos de solo lectura con etiquetas «Título», «Precio (USD)» y «Descripción», y botones
    «Copiar título», «Copiar precio (usd)» y «Copiar descripción». El botón de descripción queda
    deshabilitado si la descripción está vacía (como en la web).
  - Copiar usa `Clipboard` de `@ng-native/expo/clipboard` (`write(text)`). El resultado se muestra
    inline en el diálogo: «Título copiado», «Precio copiado», «Descripción copiada» o
    «No se pudo copiar al portapapeles» (si `write` rechaza).
  - Contenido desplazable (`scroll-view`) por descripciones largas.
- Se abre desde el botón «Anuncio» de cada tarjeta y desde «Anuncio para Revolico» del detalle,
  con el producto ya cargado en cada pantalla.

### 5. Descarga de imágenes a la galería

- Nombres de archivo: `publicationImageFileName` (misma función del anuncio).
- `src/app/core/image-cache.ts` añade `namedCachedImage(path, signedUrl, fileName)`:
  - Guarda el archivo en un subdirectorio de caché por imagen de origen (para que el nombre final
    sea exactamente `SKU-1.jpg` sin choques entre productos) y lo reutiliza si ya existe.
  - Si no está, copia la copia local ya cacheada (`cachedFile`) o descarga la URL firmada con
    `FileSystem.downloadAsync`; si no hay URL ni caché, devuelve `null`.
- `CatalogService.productImageFiles(product)` (en `src/app/core/catalog.service.ts`):
  - Firma todas las rutas en una sola llamada (`createSignedUrls`, 1 hora); si falla (sin red), usa
    solo la caché local.
  - Devuelve `{ fileName, uri }[]` solo para las imágenes que quedaron disponibles en local
    (mismo orden de `product.images`), con `fileName = publicationImageFileName(sku, path, index)`.
- `src/app/core/product-images.ts` (puro): `ALBUM_NAME = 'Gestor de Ventas'`,
  `SaveImagesResult { total, saved, failed, permissionDenied }` y
  `downloadImagesMessage(result)` con los textos de la web:
  - sin imágenes (total 0): «El producto no tiene imágenes»;
  - permiso rechazado: «No se pudo guardar en la galería. Revisa el permiso de fotos.»;
  - todo bien: «Imagen descargada» (1) o «{saved} imágenes descargadas»;
  - parcial: «Se descargaron {saved} de {total} imágenes»;
  - ninguna: «No se pudieron descargar las imágenes».
- `src/app/core/product-images.service.ts` (`ProductImagesService.saveToGallery(product)`):
  - Inyecta `CatalogService` y `MediaLibrary` de `@ng-native/expo/media-library`.
  - Si `product.images` está vacío devuelve el resultado sin tocar la galería ni pedir permiso.
  - Prepara los archivos con `catalog.productImageFiles(product)` y guarda cada uno en el álbum
    «Gestor de Ventas». `MediaLibrary.save(uri, album?)` recibe un handle `Album`, no un texto:
    - si el álbum existe (`library.album(ALBUM_NAME)`), guarda con `library.save(uri, album)`;
    - si no existe, guarda primero sin álbum (`library.save(uri)`, que además pide permiso de
      escritura) y crea el álbum con `library.createAlbum(ALBUM_NAME, [asset])`; reutiliza el
      handle devuelto para las imágenes siguientes.
  - Si `save` devuelve `null` (permiso rechazado), se detiene y marca `permissionDenied`; los
    fallos de una imagen no impiden intentar las siguientes.
  - `failed = total - saved`.
- En lista y detalle: botón deshabilitado y texto «Descargando…» mientras dura la descarga; al
  terminar se muestra `downloadImagesMessage(resultado)` en el aviso de la pantalla. Un error
  inesperado de preparación muestra «No se pudieron descargar las imágenes».

### 6. Dependencias, configuración y build

- Dependencias nuevas: `@ng-native/expo@0.34.1`, `expo-clipboard@~58.0.4`,
  `expo-media-library@~58.0.15` (versiones compatibles con Expo SDK 58 y el resto de paquetes
  `@ng-native/*` 0.34.1). Se instalan con npm/`npx expo install` y quedan en `package.json` y
  `package-lock.json`.
- `app.json`:
  - plugin `expo-media-library` con textos de permiso en español para iOS (`photosPermission`,
    `savePhotosPermission`); Android usa los permisos que añada el plugin, sin quitar `INTERNET` ni
    `ACCESS_NETWORK_STATE`.
  - `android.versionCode`: 1 → 2; `expo.version`: `1.0.0` → `1.1.0`.
- README actualizado: funciones nuevas de Productos, tabla de versión/versionCode y último APK,
  y limitaciones (las fotos se siguen subiendo solo desde la web; la descarga guarda en la galería
  en el álbum «Gestor de Ventas»; la publicación en Revolico es manual).
- Verificación: `npm test`, `npm run typecheck`, `npx expo config --type introspect` (comprueba
  plugins/permisos), revisión del diff y de seguridad. Después
  `eas build --platform android --profile preview` en la nube y se reporta el enlace del APK.
- No se hace commit ni push; `.claude/skills/` no se toca.

## Decisions and calls made (para revisar)

1. Versión: `version` a `1.1.0` y `versionCode` a `2` (el 2 es necesario para instalar encima de
   la APK actual; `1.1.0` es propuesta).
2. Colores: se alinean `success` y `danger` en el componente compartido `StatusPill`, así que
   también cambian las píldoras verdes/rojas de otras pantallas (pedidos, comisiones, ofertas,
   stock bajo); siguen siendo legibles y quedan como la web. Si se prefiere cambiar solo las de
   producto, decirlo.
3. Selector de estado: `Dialogs.choose` con título «Cambiar estado de {nombre}» y opciones
   Borrador, Publicado, Pausado y Cancelar; elegir el actual o Cancelar no hace nada.
4. Avisos: inline y fijos (lista) o bajo las acciones (detalle), con los textos de la web; sin
   toasts nativos. El mensaje nuevo para permiso de galería rechazado es «No se pudo guardar en la
   galería. Revisa el permiso de fotos.».
5. Tarjeta de la lista: zona principal para abrir el detalle y fila inferior con píldora de estado
   tocable y botones «Anuncio» / «Descargar» (sin pressables anidados).
6. Descarga: álbum «Gestor de Ventas»; si no hay red ni caché local de una imagen, esa imagen
   cuenta como fallida y se informa con el mensaje parcial o de error.

## Specs

S1. La lista de Productos ordena por fecha de creación descendente (más reciente primero) antes de
aplicar búsqueda y filtros; `CatalogService.list()` conserva el orden por nombre.
Acceptance: test de `Products` con dos productos de fechas distintas muestra primero el más
reciente; el formulario de pedidos sigue recibiendo el orden por nombre.

S2. Los estados de producto se ven en lista y detalle con la paleta legible: Publicado verde
(`#21763c`/`#ddf4e1`), Borrador rojo (`#be2323`/`#ffe6e3`), Pausado azul (`#1a609e`/`#deefff`); la
píldora siempre lleva texto.
Acceptance: test de `productStatusTone` y estilos de `StatusPill` con esos valores; revisión visual
del usuario en el teléfono.

S3. Tocar la píldora de estado en la lista o en el detalle abre el selector nativo con Borrador,
Publicado, Pausado y Cancelar; cancelar o elegir el estado actual no hace nada; elegir otro estado
lo guarda y la pantalla lo muestra de inmediato; toques repetidos mientras guarda se ignoran.
Acceptance: tests de `Products` y `ProductDetail` con `Dialogs.SOURCE` simulado verifican la
llamada a `updateStatus`, el cambio visible de la píldora y que cancelar no actualiza.

S4. El cambio de estado funciona sin conexión con cola de envío: `CatalogService.updateStatus`
actualiza SQLite, encola `product_status` y llama a `flush()`; `flush()` actualiza `products` en
Supabase con `status`, `updated_at` y `deleted_at is null`; `pull()` no pisa productos con cambios
pendientes; `pendingMutations()` conserva el `kind` real; el contador de pendientes incluye las
mutaciones de producto.
Acceptance: tests de `CatalogService.updateStatus`, `SyncService.flush` (envío, fallo y límite de
5 intentos), filtrado de productos pendientes en el pull, y `pendingMutations` con SQLite
simulado; `npm run typecheck` sin errores.

S5. Al guardar un estado se muestra «Estado actualizado»; si falla, «No se pudo actualizar el
estado». En la lista el aviso queda visible fuera del scroll.
Acceptance: tests de lista y detalle comprueban ambos textos.

S6. «Anuncio para Revolico» está disponible en la lista y en el detalle; abre un modal con los
textos exactos de la web (título, introducción, etiquetas, botones), campos de solo lectura,
precio formateado (entero `1450` o con centavos `1450.50`), botón de descripción deshabilitado si
está vacía, copiado con `Clipboard.write`, feedback inline de éxito o error, y cierre con «Cerrar»
o el botón atrás.
Acceptance: tests de `product-publication` (precio, campos, nombres de archivo) y del diálogo
(contenido, copia de cada campo con `Clipboard` simulado, feedback de éxito y de error, cierre).

S7. La descarga de imágenes está disponible en la lista y en el detalle; sin imágenes muestra «El
producto no tiene imágenes»; con imágenes usa URLs firmadas o caché local, prepara archivos
`SKU-n.ext` y los guarda en la galería dentro del álbum «Gestor de Ventas» usando `MediaLibrary`
(`album`/`createAlbum` con handle `Album` y `save(uri, album?)`); botón deshabilitado y
«Descargando…» durante la descarga; mensajes de resultado de la web y mensaje específico si se
rechaza el permiso.
Acceptance: tests de `publicationImageFileName`, de `ProductImagesService` (álbum, éxito, parcial,
permiso rechazado, sin imágenes no toca la galería), de `downloadImagesMessage` y de pantalla que
disparan la acción y muestran el aviso.

S8. Dependencias y configuración nativa: `@ng-native/expo@0.34.1`, `expo-clipboard@~58.0.4`,
`expo-media-library@~58.0.15` instalados; plugin `expo-media-library` con textos de permiso en
español en `app.json`.
Acceptance: `package.json`/`package-lock.json` actualizados; `npx expo config --type introspect`
termina sin errores y muestra el plugin; `npm test` y `npm run typecheck` en verde.

S9. Versión y APK preview: `android.versionCode` 2 y `version` 1.1.0 en `app.json`; README
actualizado; APK compilada con `eas build --platform android --profile preview`; sin commit ni
push y con `.claude/skills/` intacto.
Acceptance: build de EAS terminado con URL del APK reportada; README coherente; `git status`
muestra solo los cambios de esta tarea más `.claude/skills/` untracked.

## Tasks

- [x] T1 -> S8/S9: instalar dependencias, plugin `expo-media-library`, `version` `1.1.0` y
  `versionCode` 2 en `app.json`.
- [x] T2 -> S6: lógica pura del anuncio en `core/product-publication.ts`, con tests.
- [x] T3 -> S2/S3: tono `info` y paleta web en `StatusPill`; helper `catalog/product-status.ts` con
  tonos, opciones y selector `chooseProductStatus`, con tests.
- [x] T4 -> S3/S4: cola offline discriminada (`local-store`, `sqlite-store`, `sync.service`,
  `orders.service`), `CatalogService.updateStatus` y sus tests (incluido `pendingMutations`).
- [x] T5 -> S6: diálogo modal `ProductPublicationDialog` (copiar campos con `Clipboard`), con tests.
- [x] T6 -> S7: `namedCachedImage`, `CatalogService.productImageFiles`, `core/product-images.ts`,
  `ProductImagesService` y álbum «Gestor de Ventas», con tests.
- [x] T7 -> S1/S2/S3/S5/S6/S7: `Products` (orden por fecha, tarjeta rediseñada, estado, anuncio,
  descarga y aviso fijo), con tests.
- [x] T8 -> S2/S3/S5/S6/S7: `ProductDetail` (píldora tocable, acciones, anuncio, descarga y aviso),
  con tests.
- [x] T9 -> S8/S9: README, `npm test`, `npm run typecheck`, `npx expo config --type introspect`,
  revisión de diff y seguridad.
- [x] T10 -> S9: compilar APK preview con EAS, actualizar README/ODD y reportar el enlace sin hacer
  commit ni push.

## Execution Plan

# Paridad de productos en la APK — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Llevar a la APK de productos el orden por fecha, los estados con la paleta web, el cambio de estado con cola offline, el diálogo «Anuncio para Revolico» con portapapeles y la descarga de imágenes al álbum «Gestor de Ventas», y entregar una APK preview versionCode 2.

**Architecture:** Lógica pura en `core/` y `catalog/product-status.ts`; la cola SQLite existente pasa a mutaciones discriminadas (`order_status` / `product_status`); `ProductPublicationDialog` es un `<modal>` nativo con `Clipboard` de `@ng-native/expo`; `ProductImagesService` prepara archivos `SKU-n.ext` con nombres seguros y los guarda en la galería con `MediaLibrary` en el álbum «Gestor de Ventas». Las pantallas `Products` y `ProductDetail` orquestan las acciones y muestran avisos inline.

**Tech Stack:** Angular 22 (signals, zoneless, AOT), Angular Native 0.34.1, Expo SDK 58 / React Native 0.88.2, `@ng-native/expo@0.34.1`, `expo-clipboard@~58.0.4`, `expo-media-library@~58.0.15`, Vitest 5 + `@ng-native/testing`.

**Spec:** `odd/tasks/apk-paridad-productos.md` (secciones Design, Specs S1–S9 y decisiones aprobadas).

**Nota de corrección técnica (sin cambio de comportamiento):** `MediaLibrary.save(uri, album?)` de `@ng-native/expo` recibe un handle `Album`, no el nombre del álbum. El diseño y S7 se corrigieron para lograr el álbum «Gestor de Ventas» con `library.album(ALBUM_NAME)`, `library.createAlbum(ALBUM_NAME, [asset])` y `library.save(uri, album?)`.

### Global Constraints

- Trabajar solo en `C:\Users\DanysDev\projects\gestor-ventas-mobile`; no tocar la web, Supabase, el bucket ni `gestor-ventas.pages.dev`.
- No hacer `git add`, commit ni push; no tocar `.claude/skills/` (untracked). El repo debe quedar en la rama `fase-5-mayoristas-estafadores`, HEAD `808216d`, con los cambios locales de esta tarea.
- Stack nativo: sin DOM, JSX ni WebView; elementos nativos en minúsculas importados de `@ng-native/components`; sin backticks dentro de templates inline; estado con signals/zoneless/AOT.
- Versiones exactas: `@ng-native/expo` `0.34.1`, `expo-clipboard` `~58.0.4`, `expo-media-library` `~58.0.15`; `app.json`: `version` `1.1.0`, `android.versionCode` `2`.
- Textos, formato de precio y nombres de archivo copiados literalmente de la web (`gestor-ventas/web/src/app/core/product-publication.ts` y `product-publication-dialog.component.ts`).
- Colores de `StatusPill`: success `#21763c` sobre `#ddf4e1`; danger `#be2323` sobre `#ffe6e3`; info `#1a609e` sobre `#deefff`; neutral, primary y warning no cambian.
- La píldora siempre lleva texto; sin pressables anidados en la tarjeta de producto.
- Actualizaciones de producto en Supabase con la sesión del usuario y `.eq('id', productId).is('deleted_at', null)`; nunca exponer PAT, JWT, contraseñas, tokens ni la anon key completa en código, docs, logs o respuestas.
- Comprobaciones base por tarea: `npx vitest run --project node <archivos>` para el ciclo TDD y, al cerrar cada tarea, `npm test` y `npm run typecheck` cuando aplique. Si algo falla, corregir antes de avanzar.
- No hay paso de commit: cada tarea deja el árbol de trabajo con sus cambios y sus tests en verde.

### Review Focus

1. **Pull con mutación de producto pendiente y cola mixta:** si el servidor trae una versión más nueva de un producto con `product_status` pendiente, `pull()` no debe pisar la copia local de ese producto, pero sí aplicar los demás productos y pedidos no pendientes. Test en T4 (`sync.service.test.ts`).
2. **Descarga parcial o sin archivos disponibles:** si la firma falla y no hay caché, o solo algunas imágenes están disponibles, el resultado debe contar `failed = total - saved`, no tocar la galería si no hay archivos y mostrar el mensaje parcial o de error correcto. Tests en T6 (`catalog.service.test.ts`, `product-images.service.test.ts`, `product-images.test.ts`).
3. **Colisiones y nombres de archivo:** dos productos con el mismo SKU o rutas con mayúsculas, espacios, sin extensión o con extensión no segura no deben pisarse en caché ni salirse de `SKU-n.ext` / `producto-n.jpg`. Tests en T2 y T6 (`product-publication.test.ts`, `image-cache.test.ts`).
4. **Toques repetidos durante una actualización en curso:** mientras `updateStatus` está pendiente, un segundo toque en la píldora no debe abrir otra actualización ni duplicar la mutación en cola. Tests en T7 y T8.
5. **Álbum ausente, existente o permiso rechazado a mitad:** el primer guardado sin álbum debe crear «Gestor de Ventas» y reutilizar el handle; si el álbum existe debe usarlo; si `save` devuelve `null` tras guardar algunas imágenes debe detenerse y marcar `permissionDenied`. Tests en T6 (`product-images.service.test.ts`).

### File Structure

- `app.json`, `package.json`, `package-lock.json`: dependencias, plugin, versión y versionCode.
- `src/app/core/product-publication.ts` (+ test): precio, campos del anuncio y nombres `SKU-n.ext`.
- `src/app/ui/status-pill.ts` (+ `status-pill.test.ts`): tono `info` y paleta web.
- `src/app/catalog/product-status.ts` (+ test): estados de producto, tono y selector nativo.
- `src/app/core/offline/local-store.ts`, `sqlite-store.ts`, `sync.service.ts` (+ tests): cola discriminada y pull/flush; `src/app/core/offline/sqlite-store.test.ts`.
- `src/app/core/orders.service.ts` (+ `orders.service.test.ts`): adaptar `enqueue` sin cambiar comportamiento.
- `src/app/core/catalog.service.ts` (+ test): `updateStatus` y `productImageFiles`.
- `src/app/catalog/product-publication-dialog.ts` (+ test): modal de anuncio con portapapeles.
- `src/app/core/image-cache.ts` (+ test): `namedCachedImage`.
- `src/app/core/product-images.ts` (+ test): `ALBUM_NAME`, `ProductImageFile`, `SaveImagesResult`, `downloadImagesMessage`.
- `src/app/core/product-images.service.ts` (+ test): guardado en galería/álbum.
- `src/app/catalog/products.ts` (+ test): tarjeta, orden, acciones y aviso fijo.
- `src/app/catalog/product-detail.ts` (+ test): píldora, acciones y aviso.
- `README.md`, `odd/tasks/apk-paridad-productos.md`: documentación, verificación y log.
- Sin cambios en `src/app/app.ts`, `src/app/core/models/product.model.ts` ni la web.

---

### Task 1: Dependencias, plugin de galería y metadatos de versión

**Files:**
- Modify: `package.json`, `package-lock.json`, `app.json`

**Interfaces:**
- Produce: `@ng-native/expo@0.34.1` (`/clipboard`, `/media-library`), `expo-clipboard@~58.0.4`, `expo-media-library@~58.0.15`; `app.json` con `version: "1.1.0"`, `android.versionCode: 2` y plugin `expo-media-library`.

- [ ] **Step 1: Instalar dependencias con las versiones fijadas**

```powershell
npm install --save-exact @ng-native/expo@0.34.1
npm install expo-clipboard@~58.0.4 expo-media-library@~58.0.15
```

Verificar que `package.json` contiene exactamente `"@ng-native/expo": "0.34.1"`, `"expo-clipboard": "~58.0.4"`, `"expo-media-library": "~58.0.15"`. Si npm escribe otro prefijo, fijar esas tres entradas en `package.json` y ejecutar `npm install` para sincronizar `package-lock.json`. No agregar otras dependencias.

- [ ] **Step 2: Configurar `app.json`**

Cambiar `expo.version` a `"1.1.0"` y `android.versionCode` a `2`; conservar `INTERNET` y `ACCESS_NETWORK_STATE`. Añadir a `plugins`:

```json
["expo-media-library", {
  "photosPermission": "Permite a Gestor de Ventas acceder a tus fotos para guardar imágenes de productos.",
  "savePhotosPermission": "Permite a Gestor de Ventas guardar imágenes de productos en tu galería."
}]
```

- [ ] **Step 3: Verificar instalación y configuración**

Run: `npm ls @ng-native/expo expo-clipboard expo-media-library`
Expected: las tres dependencias aparecen con sus versiones y exit 0.

Run: `npx expo config --type introspect`
Expected: exit 0 e incluye el plugin `expo-media-library` y sus permisos; no muestra secretos.

Run: `npm test`
Expected: la suite existente sigue en verde antes de tocar código fuente.

---

### Task 2: Lógica pura del anuncio y nombres de archivo

**Files:**
- Create: `src/app/core/product-publication.ts`
- Test: `src/app/core/product-publication.test.ts`

**Interfaces:**
- Produce:
  - `export interface ProductPublication { title: string; price: string; description: string; }`
  - `export function formatPublicationPrice(price: number): string`
  - `export function buildProductPublication(product: Pick<Product, 'name' | 'price' | 'description'>): ProductPublication`
  - `export function publicationImageFileName(sku: string, path: string, index: number): string`

- [ ] **Step 1: Escribir tests que fallen**

Crear `product-publication.test.ts` con estas aserciones:

```ts
expect(formatPublicationPrice(1450)).toBe('1450');
expect(formatPublicationPrice(1450.5)).toBe('1450.50');
expect(buildProductPublication({ name: 'Camiseta', price: 1450, description: undefined }))
  .toEqual({ title: 'Camiseta', price: '1450', description: '' });
expect(buildProductPublication({ name: 'Gorra', price: 12.5, description: 'Algodón' }))
  .toEqual({ title: 'Gorra', price: '12.50', description: 'Algodón' });
expect(publicationImageFileName('ABC/01', 'p1/foto.JPG', 0)).toBe('ABC-01-1.jpg');
expect(publicationImageFileName('', 'p1/foto.png', 1)).toBe('producto-2.png');
expect(publicationImageFileName('---', 'p1/sin-extension', 0)).toBe('producto-1.jpg');
expect(publicationImageFileName('SKU', 'p1/foto.jpeg2000', 0)).toBe('SKU-1.jpg');
```

- [ ] **Step 2: Ejecutar el test para verlo fallar**

Run: `npx vitest run --project node src/app/core/product-publication.test.ts`
Expected: FAIL por módulo inexistente.

- [ ] **Step 3: Implementar la lógica copiada de la web**

Copiar la implementación de `gestor-ventas/web/src/app/core/product-publication.ts` adaptando el import a `./models/product.model.ts`: precio entero sin decimales o `toFixed(2)`; `title = name`, `description = description ?? ''`; extensión tras el último punto en minúsculas solo si coincide con `/^[a-z0-9]{1,5}$/` (si no, `jpg`, y si el punto está al inicio o no hay, `jpg`); base del SKU con `trim`, `[^A-Za-z0-9_-]+ → -`, recorte de guiones extremos y `producto` si queda vacía; sufijo `-{index + 1}`.

- [ ] **Step 4: Ejecutar el test para verlo pasar**

Run: `npx vitest run --project node src/app/core/product-publication.test.ts`
Expected: PASS.

---

### Task 3: Paleta de estados y selector nativo

**Files:**
- Modify: `src/app/ui/status-pill.ts`
- Create: `src/app/catalog/product-status.ts`
- Test: `src/app/ui/status-pill.test.ts`, `src/app/catalog/product-status.test.ts`

**Interfaces:**
- Produce:
  - `export type PillTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'`
  - `export const PRODUCT_STATUSES: readonly ProductStatus[]` (orden `draft`, `published`, `paused`)
  - `export function productStatusTone(status: ProductStatus): PillTone`
  - `export function chooseProductStatus(dialogs: Pick<Dialogs, 'choose'>, product: Pick<Product, 'name' | 'status'>): Promise<ProductStatus | null>`

- [ ] **Step 1: Escribir tests que fallen**

`status-pill.test.ts`: obtener los estilos compilados con
`(StatusPill as unknown as { ɵcmp: { styles: string[] } }).ɵcmp.styles.join('\n')` y comprobar que contienen `.success` con `background-color: #ddf4e1` y `color: #21763c`, `.danger` con `#ffe6e3`/`#be2323`, y `.info` con `#deefff`/`#1a609e`; renderizar `StatusPill` con `label: 'Pausado'`, `tone: 'info'` y comprobar que el texto «Pausado» está presente.

`product-status.test.ts`:

```ts
expect(PRODUCT_STATUSES).toEqual(['draft', 'published', 'paused']);
expect(productStatusTone('published')).toBe('success');
expect(productStatusTone('draft')).toBe('danger');
expect(productStatusTone('paused')).toBe('info');
```

Con `const choose = vi.fn(); const dialogs = { choose };` y un producto `{ name: 'Camiseta', status: 'published' }`:
- `choose.mockResolvedValueOnce(2)` → devuelve `'paused'` y `choose` fue llamado con `'Cambiar estado de Camiseta'` y `[{ label: 'Borrador' }, { label: 'Publicado' }, { label: 'Pausado' }, { label: 'Cancelar', style: 'cancel' }]`.
- `choose.mockResolvedValueOnce(3)` (Cancelar), `null`, y `1` (estado actual) → cada uno devuelve `null`.

- [ ] **Step 2: Ejecutar los tests para verlos fallar**

Run: `npx vitest run --project node src/app/ui/status-pill.test.ts src/app/catalog/product-status.test.ts`
Expected: FAIL por `info` y módulo inexistentes.

- [ ] **Step 3: Implementar tonos y helper**

En `status-pill.ts`: añadir `info` al tipo y las reglas CSS `.success`, `.danger`, `.info` con los pares exactos de la especificación; no tocar `neutral`, `primary` ni `warning`. En `product-status.ts`: definir `PRODUCT_STATUSES`, el mapeo único de tonos y `chooseProductStatus` con las etiquetas de `STATUS_LABELS`, Cancelar al final con `style: 'cancel'`; devolver `null` si el índice es `null`, fuera de rango (incluido Cancelar) o igual al estado actual.

- [ ] **Step 4: Ejecutar los tests para verlos pasar**

Run: `npx vitest run --project node src/app/ui/status-pill.test.ts src/app/catalog/product-status.test.ts`
Expected: PASS.

---

### Task 4: Cola offline discriminada y `CatalogService.updateStatus`

**Files:**
- Modify: `src/app/core/offline/local-store.ts`, `src/app/core/offline/sqlite-store.ts`, `src/app/core/offline/sync.service.ts`, `src/app/core/orders.service.ts`, `src/app/core/catalog.service.ts`
- Test: `src/app/core/offline/sync.service.test.ts`, `src/app/core/offline/sqlite-store.test.ts` (nuevo), `src/app/core/catalog.service.test.ts` (nuevo), `src/app/core/orders.service.test.ts` (nuevo)

**Interfaces:**
- Produce en `local-store.ts`:

```ts
export type PendingMutation =
  | { id: number; kind: 'order_status'; data: { orderId: string; status: OrderStatus }; createdAt: string; tries: number }
  | { id: number; kind: 'product_status'; data: { productId: string; status: ProductStatus }; createdAt: string; tries: number };
export type PendingMutationInput =
  | { kind: 'order_status'; data: { orderId: string; status: OrderStatus } }
  | { kind: 'product_status'; data: { productId: string; status: ProductStatus } };
// LocalStore añade:
updateProductStatus(id: string, status: ProductStatus, updatedAt: string): Promise<void>;
enqueue(input: PendingMutationInput, createdAt: string): Promise<void>;
```

- Produce en `CatalogService`: `async updateStatus(id: string, status: ProductStatus): Promise<void>`.
- `OrdersService.updateStatus` pasa a llamar `enqueue({ kind: 'order_status', data: { orderId: id, status } }, updatedAt)`.

- [ ] **Step 1: Escribir tests que fallen**

`sqlite-store.test.ts` (mock de `expo-sqlite` con `vi.hoisted`/`vi.mock`: `openDatabaseAsync` devuelve un `db` falso con `execAsync`, `runAsync`, `getFirstAsync`, `getAllAsync` y `withTransactionAsync` que ejecuta el callback; usar `new SqliteStore()` por test):
- `updateProductStatus('p1', 'paused', iso)` con `getFirstAsync` devolviendo la fila `p1`: `runAsync` recibe un SQL `INSERT INTO products` con id `p1`, `iso` y JSON parseable igual a la fila con `status: 'paused'` y `updated_at: iso`; si `getFirstAsync` devuelve `null`, no llama a `runAsync`.
- `pendingMutations()` con filas `order_status`, `product_status` y una desconocida: devuelve las dos primeras con su `kind` y `data` reales e ignora la desconocida.
- `enqueue({ kind: 'product_status', data: { productId: 'p1', status: 'paused' } }, iso)` guarda `'product_status'`, el JSON de datos y `iso`.

`sync.service.test.ts`:
- Adaptar el mock de Supabase a tablas: `from('orders')` expone `update().eq()` que resuelve `{ error }`; `from('products')` expone `update().eq().is('deleted_at', null)` que resuelve `{ error }`. Para `pull()`, cada tabla expone `select()` encadenable con `is`/`gt`/`in` que resuelve `{ data, error }`. Añadir `updateProductStatus` al `localStub`.
- Conservar los tests de pedidos (envío, fallo con `bumpTries` y corte, 5 intentos sin envío) adaptando las aserciones a `ordersUpdate`.
- Producto: con mutación `product_status` `{ productId: 'p1', status: 'paused' }` y éxito, llama `from('products')`, `update` con `status: 'paused'` y `updated_at: expect.any(String)`, `.eq('id', 'p1')`, `.is('deleted_at', null)`, quita la mutación y `pending()` queda en 0; no llama a `ordersUpdate`.
- Producto: si `is` resuelve `{ error: { message: 'sin red' } }`, suma un intento, no quita la mutación y corta el lote (con una mutación de pedido detrás, no la envía).
- Producto con `tries: 5`: no llama a `productsUpdate` ni a `bumpTries`.
- Pull: con `pendingMutations` conteniendo `product_status` de `p1` y `order_status` de `o1`, y respuestas de productos `[p1, p2]` y pedidos `[o1, o2]`, `putProducts` recibe solo `[p2]` y `putOrders` solo `[o2]`; `syncAll()` devuelve `true`. (Las demás tablas responden vacío; `order_items` vacío.)

`catalog.service.test.ts` (con `injectService(CatalogService, { providers: [SqliteStore, SyncService] })` y stubs):
- `updateStatus('p1', 'paused')`: llama `local.updateProductStatus('p1', 'paused', updatedAt)` y luego `local.enqueue({ kind: 'product_status', data: { productId: 'p1', status: 'paused' } }, updatedAt)` con el mismo ISO, después `sync.flush()` una vez, en ese orden.
- `list()` sigue ordenando por nombre: filas `Zapato` y `Camiseta` → `[Camiseta, Zapato]` (aunque el orden de fechas sea el contrario).

`orders.service.test.ts`: `OrdersService.updateStatus('o1', 'shipped')` llama `local.updateOrderStatus('o1', 'shipped', iso)`, `local.enqueue({ kind: 'order_status', data: { orderId: 'o1', status: 'shipped' } }, iso)` y `sync.flush()`.

- [ ] **Step 2: Ejecutar los tests para verlos fallar**

Run: `npx vitest run --project node src/app/core/offline/sqlite-store.test.ts src/app/core/offline/sync.service.test.ts src/app/core/catalog.service.test.ts src/app/core/orders.service.test.ts`
Expected: FAIL por métodos y firmas inexistentes.

- [ ] **Step 3: Implementar cola, sincronización y servicio**

- `SqliteStore.updateProductStatus`: lee con `getProduct(id)`; si no existe, no hace nada; si existe, `upsert('products', [{ ...row, status, updated_at: updatedAt }])`.
- `SqliteStore.enqueue`: inserta `input.kind`, `JSON.stringify(input.data)` y `createdAt` en `mutations`.
- `SqliteStore.pendingMutations`: devuelve `kind: row.kind` real; solo construye objetos para `order_status` y `product_status` (ignora otros `kind`).
- `SyncService.pull`: leer `pendingMutations()` antes de escribir; construir `pendingOrderIds` y `pendingProductIds`; `putProducts(productRows.filter(row => !pendingProductIds.has(row.id)))`; `putOrders(orderRows.filter(row => !pendingOrderIds.has(row.id)))`; la marca de agua usa las filas de productos recibidas.
- `SyncService.flush`: despachar por `kind`. `order_status`: `supabase.from('orders').update({ status, updated_at: now }).eq('id', orderId)`. `product_status`: `supabase.from('products').update({ status, updated_at: now }).eq('id', productId).is('deleted_at', null)`. Si no hay error, quitar mutación y seguir; si hay error, `bumpTries` y `break`; el límite de 5 intentos y el `catch` que marca `online(false)` siguen igual.
- `OrdersService.updateStatus`: adaptar `enqueue` a la nueva firma.
- `CatalogService.updateStatus`: generar `updatedAt`, `local.updateProductStatus`, `local.enqueue({ kind: 'product_status', data: { productId: id, status } }, updatedAt)` y `sync.flush()`.

- [ ] **Step 4: Ejecutar tests y typecheck**

Run: `npx vitest run --project node src/app/core/offline/sqlite-store.test.ts src/app/core/offline/sync.service.test.ts src/app/core/catalog.service.test.ts src/app/core/orders.service.test.ts`
Expected: PASS.

Run: `npm run typecheck`
Expected: exit 0.

---

### Task 5: Diálogo modal «Anuncio para Revolico»

**Files:**
- Create: `src/app/catalog/product-publication-dialog.ts`
- Test: `src/app/catalog/product-publication-dialog.test.ts`

**Interfaces:**
- Produce: componente `ProductPublicationDialog` (`selector: 'app-product-publication-dialog'`), `readonly product = input.required<Product>()`, `readonly closed = output<void>()`.
- Consume: `buildProductPublication` (T2) y `Clipboard` de `@ng-native/expo/clipboard` (`inject(Clipboard)`, `write(text)`).

- [ ] **Step 1: Escribir tests que fallen**

Con un producto de prueba (`name: 'Camiseta'`, `price: 1450.5`, `description: 'Algodón suave'`) y provider `{ provide: Clipboard, useValue: { write } }`:
- Renderizar y comprobar: cabecera «Anuncio para Revolico», botón «Cerrar», introducción exacta «Copia cada campo y selecciona USD en Revolico. La publicación es manual.», etiquetas «Título», «Precio (USD)», «Descripción», valores «Camiseta», «1450.50», «Algodón suave» y botones «Copiar título», «Copiar precio (usd)», «Copiar descripción».
- Copiar cada campo con `userEvent.press` sobre `copy-title`, `copy-price`, `copy-description`: `write` recibe respectivamente `'Camiseta'`, `'1450.50'`, `'Algodón suave'` y aparece «Título copiado», «Precio copiado», «Descripción copiada» (feedback inline en `publication-feedback`).
- Error de copia: `write.mockRejectedValueOnce(new Error('denegado'))`; pulsar `copy-title` → aparece «No se pudo copiar al portapapeles».
- Descripción vacía (`description: undefined`): el botón `copy-description` tiene `accessibilityState.disabled === true`; pulsarlo no llama a `write`.
- Cierre con «Cerrar» (`publication-close`): emite `closed` una vez. Cierre nativo: `const { fabric } = await render(...)`, `fabric.find('ModalHostView')` no es nulo y `await fireEvent(modal, 'requestClose')` emite `closed`.

- [ ] **Step 2: Ejecutar el test para verlo fallar**

Run: `npx vitest run --project node src/app/catalog/product-publication-dialog.test.ts`
Expected: FAIL por componente inexistente.

- [ ] **Step 3: Implementar el componente**

Plantilla con `<modal (requestClose)="closed.emit()">`, dentro `<safe-area-provider [reportInsets]="false">` y `<safe-area-view>`; cabecera con título y botón Cerrar; `<scroll-view>` con introducción, tres campos de solo lectura mostrados como `<text>` (etiqueta + valor) y sus botones. El botón de descripción usa `[disabled]="!publication().description"`. `publication = computed(() => buildProductPublication(this.product()))`; `feedback = signal<string | null>(null)`. `copy(text, success)` hace `try { await this.clipboard.write(text); feedback.set(success); } catch { feedback.set('No se pudo copiar al portapapeles'); }`. Sin backticks en el template.

- [ ] **Step 4: Ejecutar el test para verlo pasar**

Run: `npx vitest run --project node src/app/catalog/product-publication-dialog.test.ts`
Expected: PASS.

---

### Task 6: Descarga de imágenes a la galería (álbum «Gestor de Ventas»)

**Files:**
- Modify: `src/app/core/image-cache.ts`, `src/app/core/catalog.service.ts`
- Create: `src/app/core/product-images.ts`, `src/app/core/product-images.service.ts`
- Test: `src/app/core/image-cache.test.ts`, `src/app/core/product-images.test.ts`, `src/app/core/product-images.service.test.ts`, ampliar `src/app/core/catalog.service.test.ts`

**Interfaces:**
- Produce:
  - `export async function namedCachedImage(path: string, signedUrl: string | null, fileName: string): Promise<string | null>` en `image-cache.ts`.
  - En `product-images.ts` (puro): `export const ALBUM_NAME = 'Gestor de Ventas'`, `export interface ProductImageFile { fileName: string; uri: string; }`, `export interface SaveImagesResult { total: number; saved: number; failed: number; permissionDenied: boolean; }`, `export function downloadImagesMessage(result: SaveImagesResult): string`.
  - En `CatalogService`: `async productImageFiles(product: Product): Promise<ProductImageFile[]>`.
  - `ProductImagesService` (`@Injectable({ providedIn: 'root' })`): `async saveToGallery(product: Product): Promise<SaveImagesResult>`.

- [ ] **Step 1: Escribir tests que fallen**

`image-cache.test.ts` (mock de `expo-file-system/legacy` con `cacheDirectory: 'file:///cache/'`):
- Si el destino nombrado ya existe (`getInfoAsync` true para el destino), devuelve esa ruta sin llamar a `copyAsync` ni `downloadAsync`.
- Si el destino no existe y la copia cacheada sí (`getInfoAsync` false para destino, true para la caché de origen), crea el directorio, llama `copyAsync({ from: cached, to: target })` y devuelve `target`; `target` es `file:///cache/product-images/named/p1_foto.jpg/ABC-1.jpg` para `path='p1/foto.jpg'`, `fileName='ABC-1.jpg'`.
- Si no hay destino ni caché pero hay URL firmada, llama `downloadAsync(url, target)` y devuelve `result.uri`.
- Si no hay destino, ni caché, ni URL (`null`), devuelve `null` sin descargar.
- Ruta hostil (`path='..'`, `fileName='X-1.jpg'`, URL firmada): la clave de caché saneada es `_` y el destino queda dentro de `product-images/named/_/` (sin segmento `..`).

`product-images.test.ts`: `downloadImagesMessage` devuelve «El producto no tiene imágenes» (`total: 0`), «No se pudo guardar en la galería. Revisa el permiso de fotos.» (`permissionDenied: true` aunque haya algunas guardadas), «Imagen descargada» (`total: 1, saved: 1`), «2 imágenes descargadas» (`total: 2, saved: 2`), «Se descargaron 1 de 3 imágenes» (`total: 3, saved: 1`) y «No se pudieron descargar las imágenes» (`total: 2, saved: 0`).

`catalog.service.test.ts` (añadir mocks de `../supabase.client.ts` con `storage.from().createSignedUrls` y de `./image-cache.ts` con `namedCachedImage`; resetear mocks por test):
- Sin imágenes: `productImageFiles` devuelve `[]` sin llamar `createSignedUrls`.
- Con `images: ['p1/a.jpg', 'p2/b.png']`, SKU `'A'`: `createSignedUrls` se llama una vez con `(['p1/a.jpg', 'p2/b.png'], 3600)`; `namedCachedImage` se llama con `('p1/a.jpg', 'https://s1', 'A-1.jpg')` y `('p2/b.png', 'https://s2', 'A-2.png')`; si la segunda devuelve `null`, el resultado solo incluye `{ fileName: 'A-1.jpg', uri: 'file:///a' }`.
- Si `createSignedUrls` devuelve `{ data: null, error: { message: 'sin red' } }` o rechaza, se llama `namedCachedImage` con `signedUrl: null` para cada ruta y se devuelven solo las copias locales disponibles.

`product-images.service.test.ts` (stubs por DI: `CatalogService.productImageFiles` y `MediaLibrary` con `album`, `save`, `createAlbum`):
- Sin imágenes: devuelve `{ total: 0, saved: 0, failed: 0, permissionDenied: false }` y no llama a `productImageFiles`, `album`, `save` ni `createAlbum`.
- Álbum existente (`album` devuelve handle `a1`; `save` devuelve assets): 2 archivos → `album('Gestor de Ventas')` una vez, `save(uri, a1)` dos veces, `createAlbum` no se llama, resultado `{ total: 2, saved: 2, failed: 0, permissionDenied: false }`.
- Álbum ausente (`album` devuelve `null`; primer `save(uri)` devuelve `asset1`; `createAlbum('Gestor de Ventas', [asset1])` devuelve `a1`): con 2 archivos, el segundo usa `save(uri2, a1)`, `album` y `createAlbum` se llaman una vez, `saved: 2`.
- Permiso rechazado en el primero (`save` devuelve `null`): se detiene, `album`/`createAlbum` no se llaman, `{ total: 2, saved: 0, failed: 2, permissionDenied: true }`.
- Permiso rechazado en el segundo tras guardar el primero: `{ total: 3, saved: 1, failed: 2, permissionDenied: true }`, no intenta el tercero.
- Fallo de una imagen no bloquea las siguientes: 2 archivos, `save` rechaza en el primero y resuelve en el segundo (con álbum existente) → `saved: 1, failed: 1, permissionDenied: false`.
- Archivos disponibles parciales: 2 imágenes en el producto y `productImageFiles` devuelve 1 → se guarda 1, `{ total: 2, saved: 1, failed: 1, permissionDenied: false }`.

- [ ] **Step 2: Ejecutar los tests para verlos fallar**

Run: `npx vitest run --project node src/app/core/image-cache.test.ts src/app/core/product-images.test.ts src/app/core/product-images.service.test.ts src/app/core/catalog.service.test.ts`
Expected: FAIL por módulos y métodos inexistentes.

- [ ] **Step 3: Implementar la preparación y el guardado**

- `image-cache.ts`: renombrar el sanitizador interno a `cacheKey(path)` (`[^a-zA-Z0-9.]+ → _`, y si el resultado es vacío, `.` o `..` usar `_`); `namedCachedImage` usa un subdirectorio por imagen de origen `${CACHE_DIR}named/${cacheKey(path)}/` y destino `${dir}${fileName}` (la carpeta `named/` evita colisionar con el archivo original de `cachedFile(path)`, que ocupa `${CACHE_DIR}${cacheKey(path)}`). Si `cacheDirectory` no existe devuelve `null`; si el destino ya existe lo devuelve; si no, crea el directorio, copia `cachedFile(path)` con `FileSystem.copyAsync({ from, to })` si existe, o descarga `signedUrl` en el destino con `downloadAsync`; sin URL ni caché devuelve `null`; cualquier error devuelve `null`.
- `product-images.ts`: constantes, interfaces y `downloadImagesMessage` en el orden: `total === 0` → sin imágenes; `permissionDenied` → mensaje de permiso; `saved === total` → «Imagen descargada» si `saved === 1`, si no «{saved} imágenes descargadas»; `saved === 0` → «No se pudieron descargar las imágenes»; parcial → «Se descargaron {saved} de {total} imágenes».
- `CatalogService.productImageFiles`: si no hay imágenes devuelve `[]`; firma todas las rutas en una llamada `createSignedUrls(paths, SIGNED_URL_TTL_SECONDS)`; si falla o rechaza, URLs `null`; para cada ruta en orden calcula `publicationImageFileName(product.sku, path, index)` y llama `namedCachedImage(path, signedUrl ?? null, fileName)`; devuelve solo las que tengan `uri`.
- `ProductImagesService.saveToGallery`: si no hay imágenes devuelve el resultado cero sin más llamadas; si hay, obtiene `files = await catalog.productImageFiles(product)` (sin capturar errores aquí) y prepara `total = product.images.length`, `saved = 0`, `permissionDenied = false`; si `files` está vacío devuelve el resultado con `failed = total`. Estado del álbum: `undefined` (sin resolver), `null` (no existe) o handle. Por cada archivo dentro de `try/catch`:
  - Con handle de álbum: `asset = await library.save(uri, album)`; si `asset === null`, `permissionDenied = true` y `break`; si no, `saved++`.
  - Sin handle: `asset = await library.save(uri)` (pide permiso); si `null`, `permissionDenied = true` y `break`. Si el álbum está `undefined`, resolverlo con `album = await library.album(ALBUM_NAME)`. Si hay álbum, `await album.add(asset)`; si no, `const created = await library.createAlbum(ALBUM_NAME, [asset])`; si `created` es `null`, no contar y continuar; si no, `album = created`. Contar `saved++` solo tras añadir/crear correctamente.
  - Un `catch` por archivo no marca `permissionDenied` y continúa con el siguiente.
  - Al final `failed = total - saved` y devolver el resultado.

- [ ] **Step 4: Ejecutar tests y typecheck**

Run: `npx vitest run --project node src/app/core/image-cache.test.ts src/app/core/product-images.test.ts src/app/core/product-images.service.test.ts src/app/core/catalog.service.test.ts`
Expected: PASS.

Run: `npm run typecheck`
Expected: exit 0.

---

### Task 7: Lista de productos (orden, tarjeta, estado, anuncio y descarga)

**Files:**
- Modify: `src/app/catalog/products.ts`, `src/app/catalog/products.test.ts`

**Interfaces:**
- Consume: `CatalogService.updateStatus`, `chooseProductStatus`, `productStatusTone`, `PRODUCT_STATUSES`, `ProductPublicationDialog`, `ProductImagesService.saveToGallery`, `downloadImagesMessage`.
- Produce: `Products.filtered` ordenado por `Date.parse(b.createdAt) - Date.parse(a.createdAt)` antes de filtrar; testIDs `products-notice`, `products-scroll`, `product-{id}`, `product-status-{id}`, `product-publication-{id}`, `product-download-{id}`.

- [ ] **Step 1: Escribir/actualizar tests que fallen**

Actualizar `products.test.ts`: helper de providers con `CatalogService` (`list`, `updateStatus`), `ProductImagesService` (`saveToGallery`), `Dialogs.SOURCE` falso de Android (`platform: 'android'`, `alert: vi.fn()`, `list: vi.fn((_title, _items, _cancel, onResult) => onResult(answer))`) y, cuando se abra el anuncio, `Clipboard` simulado; usar `on: { select }` para capturar el output. Conservar los 4 tests existentes y añadir:
- **Orden:** dos productos con `created_at` `2026-01-01` y `2026-03-01`; `const { fabric } = await render(...)`; `fabric.render().indexOf('Producto reciente')` es menor que el de «Producto antiguo».
- **Cambio de estado:** producto `Publicado`; respuesta Android fila `2` (Pausado); pulsar `product-status-p1` → `updateStatus('p1', 'paused')`, aparece «Pausado», `products-notice` muestra «Estado actualizado», `select` no se llamó y `catalog.list` sigue con una sola llamada (sin recargar).
- **Cancelar/actual:** con respuesta `null` y con fila `1` (Publicado actual), pulsar `product-status-p1` → `updateStatus` no se llama y no aparece aviso.
- **Error:** `updateStatus` rechaza → `products-notice` muestra «No se pudo actualizar el estado».
- **Toques repetidos:** `updateStatus` devuelve una promesa diferida; pulsar `product-status-p1` dos veces mientras está pendiente → `updateStatus` se llama una vez; resolver y comprobar aviso.
- **Aviso fuera del scroll:** tras actualizar, `products-notice` existe y al recorrer sus padres no está dentro del nodo `products-scroll`.
- **Sin pressables anidados:** pulsar `product-status-p1` (cancelar), `product-publication-p1` y `product-download-p1` no llama a `select`; pulsar `product-p1` sí llama `select('p1')`.
- **Anuncio:** pulsar `product-publication-p1` muestra «Anuncio para Revolico» y la introducción; pulsar `publication-close` lo cierra.
- **Descarga en curso y éxito:** `saveToGallery` diferido; pulsar `product-download-p1` → aparece «Descargando…», `accessibilityState.disabled === true`, un segundo toque no vuelve a llamar; resolver `{ total: 2, saved: 2, failed: 0, permissionDenied: false }` → `products-notice` muestra «2 imágenes descargadas» y vuelve «Descargar».
- **Sin imágenes:** `saveToGallery` resuelve `{ total: 0, saved: 0, failed: 0, permissionDenied: false }` → `products-notice` muestra «El producto no tiene imágenes».
- **Error de descarga:** `saveToGallery` rechaza → `products-notice` muestra «No se pudieron descargar las imágenes».

- [ ] **Step 2: Ejecutar los tests para verlos fallar**

Run: `npx vitest run --project node src/app/catalog/products.test.ts`
Expected: FAIL por orden, testIDs y acciones inexistentes.

- [ ] **Step 3: Implementar la lista**

- `filtered`: `[...this.products()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).filter(...)`; no cambiar `CatalogService.list()`.
- Signals: `notice`, `publishing` (`Product | null`), `downloadingId` (`string | null`), `statusBusy` (`boolean`). Inyectar `Dialogs` y `ProductImagesService`.
- Plantilla: el aviso `@if (notice(); as message)` va justo debajo de `<app-filter-chips>`, fuera de `<scroll-view>` (con `testID="products-scroll"`). La tarjeta es `<view class="row">` con un `<pressable class="main" [testID]="'product-' + product.id" (press)="select.emit(product.id)">` para avatar/nombre/SKU/precio/stock y una fila inferior `card-footer` con: píldora de estado dentro de `<pressable [testID]="'product-status-' + product.id" [accessibilityLabel]="'Cambiar estado de ' + product.name" (press)="changeStatus(product)">`, píldora de stock bajo si aplica, botón «Anuncio» (`product-publication-{id}`) y botón «Descargar» (`product-download-{id}`) con `[disabled]="downloadingId() !== null"` y texto `downloadingId() === product.id ? 'Descargando…' : 'Descargar'`. Al final del bloque de lista, `@if (publishing(); as product) { <app-product-publication-dialog [product]="product" (closed)="publishing.set(null)" /> }`.
- `changeStatus(product)`: si `statusBusy()` regresa; activa `statusBusy`; `try`: `next = await chooseProductStatus(this.dialogs, product)`; si `null` regresa sin aviso; `await this.catalog.updateStatus(product.id, next)`; actualizar el producto en `products` con `status: next`; `notice.set('Estado actualizado')`; `catch`: `notice.set('No se pudo actualizar el estado')`; `finally`: `statusBusy.set(false)`.
- `download(product)`: si `downloadingId() !== null` regresa; fija `downloadingId`; `try`: `notice.set(downloadImagesMessage(await this.images.saveToGallery(product)))`; `catch`: `notice.set('No se pudieron descargar las imágenes')`; `finally`: `downloadingId.set(null)`.
- Estilos: mantener paleta Coral; añadir estilos para main/footer/acciones/notice y texto deshabilitado legible.

- [ ] **Step 4: Ejecutar tests de la pantalla y typecheck**

Run: `npx vitest run --project node src/app/catalog/products.test.ts`
Expected: PASS.

Run: `npm run typecheck`
Expected: exit 0.

---

### Task 8: Detalle de producto (píldora, acciones, anuncio y descarga)

**Files:**
- Modify: `src/app/catalog/product-detail.ts`, `src/app/catalog/product-detail.test.ts`

**Interfaces:**
- Consume: `CatalogService.updateStatus`, `chooseProductStatus`, `productStatusTone`, `ProductPublicationDialog`, `ProductImagesService.saveToGallery`, `downloadImagesMessage`.
- Produce: testIDs `detail-status`, `detail-publication`, `detail-download`, `detail-notice`.

- [ ] **Step 1: Escribir/actualizar tests que fallen**

Actualizar `product-detail.test.ts` con helper de providers (`CatalogService` con `get`/`updateStatus`, `ProductImagesService.saveToGallery`, `Dialogs.SOURCE` falso Android, `Clipboard` simulado para anuncio). Conservar los 2 tests existentes y añadir:
- **Píldora y cambio:** `Publicado` se muestra con `detail-status`; pulsar y elegir fila `2` (Pausado) → `updateStatus('p1', 'paused')`, aparece «Pausado», desaparece «Publicado», `detail-notice` muestra «Estado actualizado» y `catalog.get` se llamó una sola vez (actualización en memoria).
- **Cancelar/actual:** respuesta `null` o fila `1` → `updateStatus` no se llama.
- **Error:** `updateStatus` rechaza → «No se pudo actualizar el estado».
- **Toques repetidos:** promesa diferida de `updateStatus`; dos toques → una sola llamada.
- **Anuncio:** pulsar `detail-publication` abre el modal con «Anuncio para Revolico» y la introducción; `publication-close` lo cierra.
- **Descarga:** `saveToGallery` diferido; pulsar `detail-download` → texto «Descargando…», botón deshabilitado (`accessibilityState.disabled === true`) y no se duplica la llamada; resolver `{ total: 1, saved: 1, failed: 0, permissionDenied: false }` → `detail-notice` «Imagen descargada»; se llamó `saveToGallery(product)`.
- **Sin imágenes:** `saveToGallery` resuelve `{ total: 0, saved: 0, failed: 0, permissionDenied: false }` → `detail-notice` «El producto no tiene imágenes».
- **Error de descarga:** `saveToGallery` rechaza → `detail-notice` «No se pudieron descargar las imágenes».

- [ ] **Step 2: Ejecutar los tests para verlos fallar**

Run: `npx vitest run --project node src/app/catalog/product-detail.test.ts`
Expected: FAIL por testIDs y acciones inexistentes.

- [ ] **Step 3: Implementar el detalle**

- Sustituir el `<text class="status">` por `<pressable ... [testID]="'detail-status'" [accessibilityLabel]="'Cambiar estado de ' + data.product.name" (press)="changeStatus()"><app-status-pill [label]="statusLabel(data.product.status)" [tone]="tone(data.product.status)" /></pressable>`.
- Añadir sección de acciones tras los campos: botón «Anuncio para Revolico» (`detail-publication`) que hace `publishing.set(data.product)`; botón «Descargar imágenes» (`detail-download`) con `[disabled]="downloading()"` y texto `downloading() ? 'Descargando…' : 'Descargar imágenes'`; debajo, `@if (notice(); as message) { <text class="notice" testID="detail-notice">{{ message }}</text> }`.
- Al final del bloque con detalle, `@if (publishing(); as product) { <app-product-publication-dialog [product]="product" (closed)="publishing.set(null)" /> }`.
- Signals `notice`, `publishing`, `downloading`, `statusBusy`; `changeStatus` y `download` con la misma lógica y textos que en T7, actualizando `detail` en memoria con `{ ...current, product: { ...current.product, status: next } }` y sin recargar. `tone(status)` delega en `productStatusTone`.

- [ ] **Step 4: Ejecutar tests de la pantalla y typecheck**

Run: `npx vitest run --project node src/app/catalog/product-detail.test.ts`
Expected: PASS.

Run: `npm run typecheck`
Expected: exit 0.

---

### Task 9: README, verificación completa y revisión de seguridad

**Files:**
- Modify: `README.md`, `odd/tasks/apk-paridad-productos.md`

- [ ] **Step 1: Actualizar README (sin inventar URL de APK nueva)**

- Tabla de datos: `versionCode 2`, versión `1.1.0`.
- Productos: orden más reciente primero; estados con colores web y texto; cambio de estado desde lista/detalle (también sin conexión, en cola); «Anuncio para Revolico» (copiar título, precio, descripción; publicación manual); «Descargar»/«Descargar imágenes» a la galería en álbum «Gestor de Ventas» con nombres `SKU-n.ext`.
- Arquitectura: añadir `@ng-native/expo 0.34.1`, `expo-clipboard ~58.0.4` y `expo-media-library ~58.0.15`; reflejar los archivos nuevos en la estructura.
- Offline: `mutations` guarda cambios de estado de pedidos y productos; `pull()` no pisa pedidos ni productos con mutación pendiente; `flush()` despacha por tipo; productos disponibles sin conexión también para cambio de estado; la descarga usa URLs firmadas o caché local.
- Tablas «Qué se gestiona solo en la web» y «Limitaciones conocidas»: cambiar estado de producto en app y web; fotos se suben solo desde la web; descarga a galería/álbum; publicación en Revolico manual; altas sin conexión no, solo cambios de estado de pedidos y productos.
- Dejar la URL del último APK preview pendiente de actualizar en T10.

- [ ] **Step 2: Ejecutar todas las comprobaciones**

Run: `npm test`
Expected: todos los archivos y tests PASS (anotar el conteo real).

Run: `npm run typecheck`
Expected: exit 0.

Run: `npx expo config --type introspect`
Expected: exit 0, plugin `expo-media-library` presente.

Run: `git diff --check`
Expected: exit 0, sin errores de espacios.

- [ ] **Step 3: Revisar diff y seguridad**

Revisar `git diff -- . ':!package-lock.json'` y `git status --short`:
- Sin secretos, tokens, JWT, contraseñas ni anon key completa en líneas añadidas; sin logs nuevos de datos sensibles.
- `updateStatus` remoto limitado a `products`/`orders` con `.eq('id', ...).is('deleted_at', null)` en productos; `pendingMutations` solo acepta kinds conocidos; SQL con parámetros.
- Nombres de archivo y subcarpetas de caché saneados (sin `/`, `\` ni `..` como segmentos); no se escribe fuera de la caché de la app ni se sobrescriben archivos de otro producto.
- Permisos de `app.json` sin ampliaciones manuales inseguras; plugin de galería solo con textos de permiso.
- `README` con el conteo real de tests y fecha 2026-12-29.
- `git log -1 --oneline` sigue en `808216d`; `git status --short` solo muestra cambios de esta tarea más `.claude/skills/` y `odd/tasks/apk-paridad-productos.md` untracked; `.claude/skills/` intacto. No ejecutar `git add`, commit ni push.

- [ ] **Step 4: Actualizar el documento ODD**

Marcar T1–T9 como hechas, registrar en `## Log` los resultados reales (tests, typecheck, introspect, revisión) y dejar T10 pendiente. Actualizar el `Status` a «plan en ejecución» o «implementación verificada, falta APK» según corresponda.

---

### Task 10: Compilar APK preview con EAS y cerrar

**Files:**
- Modify: `README.md`, `odd/tasks/apk-paridad-productos.md`

- [ ] **Step 1: Compilar en EAS**

Run (desde `C:\Users\DanysDev\projects\gestor-ventas-mobile`, con timeout amplio): `eas build --platform android --profile preview --non-interactive` (si `eas` no está en el PATH, usar `npx eas-cli build --platform android --profile preview --non-interactive`).
Expected: build terminado con éxito; capturar la URL de la página del build y la URL de descarga del APK (artefacto). No mostrar credenciales ni tokens. Si falla por un problema de código/config dentro del alcance, corregir, volver a ejecutar las comprobaciones de T9 y reintentar; si es un bloqueo externo de EAS, reportarlo sin inventar URL.

- [ ] **Step 2: Actualizar README con el build real**

En «Compilar la app», sustituir el último APK preview por el build nuevo (id corto, versionCode `2`, URL de descarga y URL de la página del build). En «Tests y verificación» y «Estado del proyecto», reflejar conteos reales, `typecheck`, `introspect` y build EAS completado. Mantener el enlace al build anterior solo si se conserva como historial; no dejar enlaces ambiguos.

- [ ] **Step 3: Cerrar el documento ODD y verificar el árbol**

Actualizar `Status` a `done (2026-12-29)`, marcar T10, registrar en `## Log` el id/URL del build y confirmar:
Run: `git log -1 --oneline`
Expected: `808216d ...` (sin commits nuevos).
Run: `git status --short`
Expected: solo los archivos modificados/nuevos de esta tarea, `.claude/skills/` y `odd/tasks/apk-paridad-productos.md`; sin artefactos inesperados.

- [ ] **Step 4: Reportar al usuario**

Resumen breve en español: cambios entregados, enlace de descarga del APK y página del build, resultado de tests/typecheck, confirmación de que no hubo commit/push y de que la web/Supabase no se tocaron. Mencionar la corrección técnica del álbum (`MediaLibrary.save` con handle `Album` + `album`/`createAlbum`) y que la verificación visual en teléfono físico queda pendiente por parte del usuario.

## Log

L1. «ahora quiero llevar todos estos cambios nuevos que hicimos a la apk, entiendes?» — los
cambios de la web son orden por fecha de creación, estados con colores legibles, cambio de estado
de producto y diálogo «Anuncio para Revolico» con copia de campos y descarga de imágenes.

L2. Alcance confirmado por el usuario: código + APK preview con EAS (sin commit ni push);
imágenes a la galería en un álbum «Gestor de Ventas»; cambio de estado y acciones de anuncio y
descarga en lista y detalle; cambio de estado sin conexión con cola de envío como los pedidos.

L3. Reconocimiento: la APK es `C:\Users\DanysDev\projects\gestor-ventas-mobile` (Angular Native +
Expo, sin DOM/WebView). Hoy: la lista ordena por nombre desde `CatalogService.list()`, los estados
usan success/warning/neutral, el detalle muestra el estado en texto plano, la cola solo admite
`order_status` (`SqliteStore.pendingMutations` fuerza ese `kind`) y no hay portapapeles ni
galería. `@ng-native/device` ya trae `Dialogs` y `Sharing`; `@ng-native/expo` no está instalado.
EAS CLI 28.5.0 está logueado como `danysdeveloper`; `/android` e `/ios` están gitignored y el
proyecto se genera en EAS con prebuild.

L4. T1–T3 hechas antes del corte por límite (dependencias, `app.json`, anuncio puro, paleta y
selector). Evidencia: `npm ls` con las tres dependencias; 10 tests nuevos en verde.

L5. T4 completada (2026-12-29): cola discriminada `order_status`/`product_status`, `updateProductStatus`
en SQLite, `pendingMutations` con el kind real, `pull()` sin pisar pedidos ni productos pendientes,
`flush()` por tipo, `CatalogService.updateStatus` y `enqueue` adaptado en pedidos. Tests nuevos:
`offline/sqlite-store.test.ts` (4), `catalog.service.test.ts`, `orders.service.test.ts` y
`sync.service.test.ts` (5, incluido el pull). Resultado: 4 archivos / 12 tests PASS; `npm test`
31 archivos / 107 tests PASS; `npm run typecheck` exit 0.

L6. T5 y T6 completadas: diálogo modal «Anuncio para Revolico» con `Clipboard` (6 tests),
`namedCachedImage`, `productImageFiles`, `ProductImagesService` con álbum «Gestor de Ventas»
(22 tests entre caché, mensajes, servicio y catálogo), y textos exactos de la web.

L7. T7 y T8 completadas: lista (orden por fecha, tarjeta con estado/anuncio/descarga, aviso fijo
fuera del scroll, 15 tests) y detalle (píldora tocable, acciones, aviso, 10 tests).

L8. T9: `npm test` 35 archivos / 152 tests PASS; `npm run typecheck` exit 0; `npx expo config
--type introspect` exit 0 con el plugin `expo-media-library` y sus textos; `git diff --check` exit 0;
revisión de secretos del diff sin hallazgos. README actualizado (1.1.0, versionCode 2, funciones
nuevas, 152 tests).

L9. T10: build de EAS `b321ab60-b137-4873-b1eb-4ffd85293952` FINISHED (perfil `preview`, versión
1.1.0, versionCode 2, APK de distribución interna). Descarga:
https://expo.dev/artifacts/eas/-aX5tboHEPdv9UDyvcFVStxLohVwcBHLM-LpBj0mmtk.apk. Sin commit ni
push; `git log -1` sigue en `808216d`. El APK incluye los cambios locales porque EAS archiva el
árbol de trabajo. Verificación visual en un teléfono físico: pendiente del usuario.
