# Gestor de Ventas · App móvil

Aplicación móvil de **Gestor de Ventas**, el sistema de gestión para negocios de venta por
comisión. Permite consultar catálogo, pedidos, ofertas mayoristas, clientes, reportes de
estafadores, comisiones y finanzas desde el teléfono, crear registros y seguir trabajando sin
conexión. Comparte la misma base de datos **Supabase** que la versión web.

Está construida con **Angular 22** y **Angular Native** sobre **Expo SDK 58** (React Native +
Fabric): renderiza componentes nativos reales de Android e iOS, sin DOM, sin JSX y sin WebView.

| Dato | Valor |
| --- | --- |
| Plataformas | Android e iOS (Expo SDK 58, React Native 0.88) |
| Paquete Android | `com.gestorventas.app` (versionCode `7`) |
| Versión | `1.1.5` |
| Backend | Supabase (PostgreSQL + Auth + RLS), compartido con la web |
| Repositorio | <https://github.com/danysDeveloper/gestor-ventas-mobile> |
| Proyecto EAS | `@danysdeveloper/gestor-ventas-mobile` |

> **Estado:** fases 1–8 implementadas. El código completo está en la rama
> `fase-5-mayoristas-estafadores`; `main` todavía conserva la Fase 1 (acceso con Supabase). Hay un
> APK de vista previa publicado en EAS (ver [Compilar la app](#compilar-la-app)).

## Tabla de contenido

- [Funcionalidades](#funcionalidades)
- [Altas desde la app](#altas-desde-la-app)
- [Qué se gestiona solo en la web](#qué-se-gestiona-solo-en-la-web)
- [Arquitectura y stack](#arquitectura-y-stack)
- [Modo offline y sincronización](#modo-offline-y-sincronización)
- [Requisitos](#requisitos)
- [Configuración](#configuración)
- [Desarrollo](#desarrollo)
- [Tests y verificación](#tests-y-verificación)
- [Compilar la app](#compilar-la-app)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Seguridad y privacidad](#seguridad-y-privacidad)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Estado del proyecto](#estado-del-proyecto)

## Funcionalidades

### Acceso y sesión

- Inicio de sesión con correo y contraseña contra Supabase Auth.
- La sesión se guarda en el dispositivo (`AsyncStorage`) y se mantiene al cerrar y reabrir la
  app; el token se renueva automáticamente.
- Tras **5 contraseñas incorrectas seguidas**, el acceso se bloquea **20 minutos** en el
  dispositivo y se muestra el tiempo restante.
- La petición de acceso tiene un tiempo máximo de espera de **15 segundos**.
- Cierre de sesión desde **Más → Salir**.

### Navegación

La app usa **5 pestañas fijas**; **Inicio** es la pantalla inicial.

| Pestaña | Contenido |
| --- | --- |
| **Inicio** | Resumen del mes, avisos y últimos pedidos |
| **Pedidos** | Lista, detalle y alta de pedidos |
| **Productos** | Catálogo, detalle y alta de productos |
| **Mayoristas** | Ofertas mayoristas y su detalle (solo lectura) |
| **Más** | Clientes, Proveedores, Canales, Estafadores, Comisiones, Finanzas y Salir |

La cabecera muestra el estado de la conexión y de la cola de envío:

- **«Sin conexión · ves la copia del teléfono»** cuando no hay red.
- **«N sin enviar»** cuando hay cambios pendientes de enviar.
- En las pantallas que se abren desde **Más**, aparece **«‹ Más»** para volver atrás.

### Inicio

Resumen calculado a partir de la copia local del teléfono:

- **Métricas del mes en curso:** ventas del mes, comisiones de los pedidos del mes, pedidos
  pendientes («Por atender»), ofertas mayoristas activas y reportes de estafa del mes. Los pedidos
  **cancelados o devueltos no suman dinero** (ni ventas ni comisiones); el contador de pedidos del
  mes sí incluye todos los estados.
- **«Requiere atención»:** pedidos pendientes, stock bajo, cambios sin enviar y reportes de estafa
  del mes. Se considera stock bajo un stock **menor o igual que 5**; se listan hasta **5 productos**
  publicados o pausados (los borradores no cuentan), ordenados de menor a mayor stock.
- **«Productos por reponer»:** los productos con stock bajo.
- **«Últimos pedidos»:** los 3 pedidos más recientes.

### Productos

- Lista con buscador por **nombre o SKU** y filtros por estado: **Todos, Publicados, Pausados,
  Borradores y Stock bajo**.
- Ordenados por **fecha de creación, el más reciente primero**.
- Estados con color y texto: **Publicado** (verde), **Borrador** (rojo) y **Pausado** (azul).
- Detalle con foto, SKU, estado, precio público, comisión, proveedor, canales y stock.
- **Cambiar el estado** desde la píldora de la lista o del detalle. Funciona sin conexión: el cambio
  se guarda en el teléfono y se envía cuando vuelve la red.
- **Anuncio para Revolico:** muestra título, precio (USD) y descripción del producto para copiar
  cada campo. La publicación sigue siendo manual.
- **Descargar** las imágenes del producto a la galería, en el álbum **«Gestor de Ventas»**, con los
  nombres `SKU-1.jpg`, `SKU-2.png`…
- Alta desde **+ Nuevo** (ver [Altas desde la app](#altas-desde-la-app)). Las fotos se añaden
  únicamente desde la web.

### Pedidos

- Lista con buscador por **cliente o teléfono** y filtros por estado: **Todos, Pendientes, En
  proveedor, Enviados, Entregados y Cancelados**.
- Detalle con ítems, totales y cambio de estado, limitado a las transiciones válidas:

  | Estado actual | Estados a los que puede pasar |
  | --- | --- |
  | `pending` (Pendiente) | `sent_to_supplier` (Enviado a proveedor), `cancelled` |
  | `sent_to_supplier` (Enviado a proveedor) | `shipped` (Enviado), `cancelled` |
  | `shipped` (Enviado) | `delivered` (Entregado), `cancelled`, `returned` (Devuelto) |
  | `delivered` (Entregado) | `returned` (Devuelto) |
  | `cancelled` / `returned` | Estados finales, sin cambios |

- El cambio de estado se guarda primero en el teléfono y se encola; si no hay red, se envía cuando
  vuelve la conexión.
- Alta de pedido desde **+ Nuevo**: cliente de la lista o nombre libre, canal, notas, ítems y
  **selector múltiple de productos inline** (selector de proveedor para filtrar, buscador y lista; tocar
  un producto lo agrega al momento y los ya agregados muestran «Ya agregado»).
- **Vales de proveedor:** botón **Cargar vale** que abre el texto de la plantilla del proveedor ya
  rellenado con los datos automáticos del pedido (cliente, producto, precios, comisión, total) en un
  textarea grande y editable, con casillas si el proveedor tiene varios vales. Al crear el pedido se
  abre WhatsApp (`wa.me`) con el teléfono del proveedor y el texto listo para enviar (sin vales
  vacíos). Los datos escritos en el vale no se guardan en la base.

### Mayoristas

- Lista de ofertas con buscador por **oferta o proveedor** y filtros: **Todas, Activas, Normal e
  Importación**.
- Detalle con foto, descripción, notas, unidades por empaque y unidad base (solo en ofertas
  normales), escalones de precio, comisión y proveedor.
- **Solo lectura:** las ofertas se crean y editan en la web. Sus datos se replican en el teléfono
  para poder consultarlos sin conexión.

### Más

- **Clientes:** lista con buscador por nombre, teléfono o correo, disponible sin conexión (copia
  local), y alta desde **+ Nuevo**.
- **Proveedores y canales:** listas con buscador y alta desde **+ Nuevo**. Requieren conexión; no se
  copian al teléfono. Al tocar un proveedor se abre su edición: datos de contacto y **vales de
  WhatsApp** (título + plantilla con variables `{{clave}}`; agregar y quitar vales).
- **Estafadores:** reportes con búsqueda por nombre, teléfono, dirección o quién reportó, detalle
  del reporte y alta desde **+ Nuevo**. Se guardan en la copia local. Contienen datos personales de
  terceros: ver [Seguridad y privacidad](#seguridad-y-privacidad).
- **Comisiones:** pendiente y cobrado por moneda (USD y CUP, sin convertir entre sí), con filtro por
  estado: **Todas, Pendientes y Cobradas**. Solo lectura y requiere conexión; la liquidación se hace
  en la web.
- **Finanzas:** resumen del mes en curso por moneda (cobrado, gastos, pendiente y neto) y lista de
  movimientos (entradas y gastos) con filtro **Todo, Entradas y Gastos**. Requiere conexión. Desde
  **+ Gasto** se registra un gasto nuevo; la liquidación y la edición de gastos se hacen en la web.
- **Salir:** cierra la sesión de Supabase en el dispositivo.

## Altas desde la app

Desde la Fase 7 la app puede crear registros. **Todas las altas escriben directamente en Supabase y
requieren conexión**: sin red, el formulario muestra «Necesitas conexión para crear» y no encola la
creación. En productos, pedidos, clientes y estafadores, la fila creada se copia además a la réplica
local del teléfono.

| Registro | Campos | Notas |
| --- | --- | --- |
| **Producto** | Nombre\*, descripción, precio público\*, stock, costo de proveedor, tipo de comisión\* (porcentaje o monto fijo), valor de comisión\*, estado (borrador / publicado / pausado), proveedor y canales | El SKU lo genera la base de datos. La comisión porcentual no puede superar 100 %. El stock debe ser entero ≥ 0. |
| **Pedido** | Cliente\* (de la lista o nombre libre + teléfono opcional), canal de venta, notas e ítems\* (producto, cantidad y precio unitario) y vale opcional | Al menos un ítem; cantidad entera ≥ 1 y precio ≥ 0. La comisión se calcula por línea (porcentaje del total de la línea o monto fijo × cantidad) y el total del pedido es la suma de los ítems. Crea el pedido, sus ítems y sus comisiones; si hay vale, abre WhatsApp al crearlo. |
| **Cliente** | Nombre\*; teléfono, correo, dirección y notas opcionales | |
| **Proveedor** | Nombre\*; persona de contacto, teléfono, correo, notas y vales (título + texto) opcionales | Cada vale necesita título y texto; los vacíos se descartan. |
| **Canal** | Nombre\* y notas opcionales | |
| **Estafador** | Nombre\* y al menos un teléfono\*; dirección, detalles y «reportado por» opcionales | Varios teléfonos separados por coma; se normalizan antes de guardar. |
| **Gasto** | Categoría\*, monto\* (mayor que cero), moneda (USD o CUP), descripción y fecha (formato `aaaa-mm-dd`, por defecto hoy) | |

Los campos marcados con \* son obligatorios.

## Qué se gestiona solo en la web

La web (`gestor-ventas`) es la superficie completa de administración. La app móvil está orientada al
trabajo de campo: consulta, cambio de estado de pedidos y altas rápidas.

| Función | Dónde se hace |
| --- | --- |
| Editar o borrar productos, pedidos, clientes, canales y estafadores | Web |
| Editar proveedores y sus vales de WhatsApp | App y web |
| Fotos de producto | Web |
| Crear, editar y pausar ofertas mayoristas; reservas de importación | Web |
| Liquidar comisiones (marcar como cobradas) | Web |
| Editar o borrar gastos | Web |
| Cambiar el estado de un pedido o de un producto | App y web |
| Anuncio para Revolico (copiar título, precio y descripción) | App y web |
| Descargar las imágenes de un producto | App y web |
| Crear productos, pedidos, clientes, proveedores, canales, estafadores y gastos | App y web |

## Arquitectura y stack

| Capa | Tecnología |
| --- | --- |
| Framework | Angular 22 (componentes standalone, signals, zoneless, AOT) |
| Render nativo | Angular Native 0.34.1 (`@ng-native/components`, `platform`, `fabric`, `metro`, `device`, `testing`) |
| Runtime móvil | Expo SDK 58 (`expo ~58.1.0`), React Native 0.88.2, React 19.3 |
| Cliente backend | `@supabase/supabase-js` 2.121 |
| Almacenamiento local | `expo-sqlite` 58.0.20 (réplica) y `@react-native-async-storage/async-storage` 2.2.0 (sesión y bloqueo de acceso) |
| Conectividad | `@react-native-community/netinfo` 12.0.1 |
| Archivos | `expo-file-system` 58.0.18 (caché de imágenes) |
| Portapapeles y galería | `@ng-native/expo` 0.34.1 con `expo-clipboard` 58.0.4 y `expo-media-library` 58.0.15 |
| Tests | Vitest 5 + `@ng-native/testing` 0.34.1 |
| Tipos | TypeScript 6.0.3 (`ngc --noEmit`) |

- **Sin DOM ni navegador:** las plantillas usan elementos nativos (`<view>`, `<text>`,
  `<scroll-view>`, `<text-input>`, `<pressable>`, `<image>`) y hojas de estilo CSS que se compilan a
  estilos nativos. El estado se maneja con signals.
- **Raíz:** `src/main.ts` monta `App` (`src/app/app.ts`), que concentra el acceso, las 5 pestañas,
  las pantallas de «Más» y la navegación al detalle.
- **Servicios:** en `src/app/core/` con un único cliente Supabase (`supabase.client.ts`). La lógica
  de negocio pura (comisión por línea, monedas, estados de pedido, resumen del Inicio, finanzas)
  vive en funciones sin Angular, fáciles de testear.
- **Lectura offline-first:** las pantallas con copia local leen siempre de SQLite a través de
  `offline/`, nunca directamente de Supabase; la sincronización es la que actualiza la réplica.
- **UI reutilizable:** `src/app/ui/` agrupa tarjetas de métricas, pills de estado, chips de filtro,
  campos de formulario, acciones de formulario y estados de carga/vacío.

## Modo offline y sincronización

### Qué se guarda en el teléfono

| Tabla SQLite | Contenido |
| --- | --- |
| `products` | Productos (incluidos borradores) |
| `orders` | Pedidos |
| `order_items` | Ítems de los pedidos |
| `customers` | Clientes |
| `wholesale_offers` | Ofertas mayoristas con sus escalones de precio y comisión |
| `scammers` | Reportes de estafadores |
| `mutations` | Cola de cambios pendientes (estado de pedidos y de productos) |
| `meta` | Marca de última sincronización y metadatos |

### Cómo sincroniza

1. **Bajada (pull):** las pantallas lanzan `syncAll()` al abrirse y al volver la red. Se consultan
   `products`, `orders`, `customers`, `wholesale_offers`, `scammers` y los `order_items` de los
   pedidos que cambiaron, filtrando por `updated_at` mayor que la última marca. Los productos y
   estafadores con `deleted_at` se excluyen. Las ofertas traen su proveedor, escalones de precio y
   escalones de comisión.
2. **Marca de sincronización:** se guarda el `updated_at` más reciente recibido menos **5 segundos**
   de solape (`OVERLAP_MS = 5000`) para no perder cambios por desfase de reloj.
3. **Escritura local:** todo se guarda en SQLite y las pantallas leen de ahí, así que se ven igual
   con o sin red. Un pedido o un producto con cambio de estado pendiente **no se sobrescribe** con
   la copia del servidor.
4. **Subida (push):** el cambio de estado se escribe primero en SQLite y se encola en `mutations`
   con su tipo (`order_status` o `product_status`). La cola se envía al momento si hay red, al
   arrancar la app y cuando NetInfo avisa de que volvió la conexión. Se detiene en el primer fallo y
   deja de reintentar una mutación tras **5 intentos** (`MAX_TRIES = 5`).
5. **Imágenes:** `image-cache.ts` descarga las fotos a la caché de archivos del teléfono la primera
   vez y las reutiliza. La descarga a la galería reutiliza esa caché o baja la imagen firmada, con
   el nombre final `SKU-n.ext`.
6. **Altas:** se hacen con red contra Supabase y luego se copian a la réplica local (ver
   [Altas desde la app](#altas-desde-la-app)).

### Disponibilidad sin conexión

| Sección | Sin conexión | Origen de los datos |
| --- | --- | --- |
| Inicio | Sí | Réplica local |
| Productos (lista y detalle) | Sí; los cambios de estado quedan en cola | Réplica local + cola |
| Pedidos (lista y detalle) | Sí; los cambios de estado quedan en cola | Réplica local + cola |
| Mayoristas (lista y detalle) | Sí | Réplica local |
| Clientes | Sí | Réplica local |
| Estafadores (lista y detalle) | Sí | Réplica local |
| Proveedores y canales | No | Supabase (con red) |
| Comisiones | No | Supabase (con red) |
| Finanzas | No | Supabase (con red) |
| Altas (cualquier formulario) | No | Supabase (con red) |

## Requisitos

- **Node.js 20 o superior** y npm.
- Para desarrollo: la app **Expo Go** (SDK 58) en el teléfono, o un emulador de Android / simulador
  de iOS.
- Para compilar en local: **Android SDK** (`ANDROID_HOME`, `platform-tools`, `build-tools`) y
  **JDK 17 o superior**.
- Para compilar en la nube con **EAS**: cuenta de Expo con acceso al proyecto
  (`@danysdeveloper/gestor-ventas-mobile`).

## Configuración

`src/environments/environment.ts` contiene la URL del proyecto Supabase y la publishable key (la
misma que usa la web):

```ts
export const environment = {
  supabaseUrl: 'https://<proyecto>.supabase.co',
  supabaseAnonKey: '<publishable key>',
};
```

- La publishable/anon key es **pública por diseño**; la seguridad la dan las políticas **RLS** de
  Supabase. El esquema y las políticas se gestionan desde el proyecto web.
- **Nunca** pongas la key `service_role`, contraseñas, PATs ni otros secretos en la app, en
  `environment.ts` o en el repositorio.
- Si cambias de proyecto Supabase, actualiza `src/environments/environment.ts`.

## Desarrollo

```sh
npm install
npm start          # Metro: escanea el QR con Expo Go o pulsa a / i
npm run android    # compila y abre en emulador o dispositivo Android (expo run:android)
npm run ios        # compila y abre en simulador iOS (requiere macOS)
npm test           # tests en Node contra una capa nativa falsa, sin emulador
npm run typecheck  # valida metro.config.js y comprueba tipos con ngc
```

| Script | Qué hace |
| --- | --- |
| `npm start` | Arranca Metro (`expo start`) |
| `npm run android` | Compila y ejecuta la app en Android (`expo run:android`) |
| `npm run ios` | Compila y ejecuta la app en iOS (`expo run:ios`) |
| `npm test` | Ejecuta Vitest con el proyecto `node` (`vitest run --project node`) |
| `npm run typecheck` | Ejecuta `node metro.config.js && ngc -p tsconfig.json --noEmit` |
| `npm run web` | No soportado: la app es solo nativa (iOS y Android) |

Los tests de dispositivo (`src/**/*.device.ts`, por ejemplo `src/app/app.device.ts`), que corren
dentro de la app real sobre vistas nativas, van aparte y necesitan emulador o simulador:

```sh
npx vitest --project android
npx vitest --project ios
```

La primera ejecución de un proyecto de dispositivo compila y arranca la app; las siguientes son
más rápidas.

## Tests y verificación

- **Suite en Node:** `npm test` ejecuta **38 archivos / 172 tests** con Vitest (proyecto `node`),
  usando `@ng-native/testing` sobre una capa nativa falsa. Cubre lógica de dominio (comisiones,
  monedas, estados de pedido, resumen del Inicio, finanzas), servicios con Supabase simulado, la
  réplica local, la cola de sincronización y pantallas de la app.
- **Tests de dispositivo:** `npx vitest --project android` / `--project ios` ejecutan los archivos
  `*.device.ts` dentro de la app en un emulador o simulador.
- **Tipos:** `npm run typecheck` termina sin errores.
- **Configuración Expo:** `npx expo config --type introspect` resuelve la configuración de la app y
  sus plugins.

Última verificación registrada (2026-12-30): `npm test` → 38 archivos / 172 tests PASS;
`npm run typecheck` → exit 0. Los vales, su diálogo y el selector inline no se revisaron
visualmente en un teléfono.

## Compilar la app

### Opción 1: EAS (en la nube, recomendado)

El proyecto ya está vinculado a EAS en `app.json` (`owner: danysdeveloper`,
`extra.eas.projectId` y el plugin `@ng-native/metro/app.plugin.cjs`).

```sh
npm install -g eas-cli     # o usa npx eas-cli
eas login
eas build --platform android --profile preview
```

Perfiles definidos en `eas.json`:

| Perfil | Resultado | Uso |
| --- | --- | --- |
| `preview` | APK con distribución interna | Probar en teléfonos sin tiendas |
| `production` | AAB (Android App Bundle) | Publicar en Google Play |

- La versión y el `versionCode` se toman de `app.json` (`appVersionSource: "local"`). Si cambias
  `android.package`, actualiza también el identificador en la ficha de la app.
- EAS genera y gestiona la keystore de Android en el primer build.
- Para iOS se necesita macOS/Xcode o configurar credenciales de Apple en EAS; los perfiles actuales
  están orientados a Android.
- Último APK de vista previa publicado (build `080e3e9f`, versión `1.1.5`, versionCode `7`):
  - Descarga: <https://expo.dev/artifacts/eas/X-OPnuzRVIyM3MGeLx1jAS6dS7AF0Nt2P8IOT0yZyYI.apk>
  - Página del build:
    <https://expo.dev/accounts/danysdeveloper/projects/gestor-ventas-mobile/builds/080e3e9f-d774-440d-ba18-69d437789c56>
- APK anterior (versión `1.1.3`, versionCode `5`, build `1f3a5cbf`):
  - Descarga: <https://expo.dev/artifacts/eas/D2ZwIVwL1d3WtnzFVqwcKd1Btyz7AJMzvb9jB5kNTDY.apk>
- APK anterior (versión `1.1.2`, versionCode `4`, build `6a1827ae`):
  <https://expo.dev/artifacts/eas/Fdptik_tv4M5GWh9QU_xzVNhT-eXC-LTC5NGQbx6rOA.apk>
- APK anterior (versión `1.1.1`, versionCode `3`, build `e2097575`):
  <https://expo.dev/artifacts/eas/YXjEIabhOMY6jWCblShz4ZeKrgxbxjTdYcAV41nn-E4.apk>

### Opción 2: compilación local con Android SDK

```sh
npx expo prebuild --platform android
cd android
./gradlew assembleRelease        # Windows: gradlew.bat assembleRelease
```

El APK queda en `android/app/build/outputs/apk/release/app-release.apk`.

- `npx expo prebuild` genera el proyecto nativo `android/` a partir de `app.json`.
- La plantilla firma el build de release con la clave de debug mientras no configures una keystore
  propia; para publicar, usa EAS o configura tu keystore.
- Para ejecutar en desarrollo sin Expo Go: `npx expo run:android`.

## Estructura del proyecto

```text
.
├── app.json                  configuración de Expo (nombre, iconos, permisos, EAS)
├── eas.json                  perfiles de compilación (preview APK / production AAB)
├── vitest.config.mts         proyectos de test: node, ios y android
├── metro.config.js           configuración de Metro
├── tsconfig.json             configuración de TypeScript
├── assets/                   icono, icono adaptativo de Android y splash
└── src/
    ├── main.ts               arranque: monta App
    ├── environments/
    │   └── environment.ts    URL de Supabase y publishable key
    └── app/
        ├── app.ts            raíz: sesión, 5 pestañas, «Más», cabecera y navegación
        ├── app.test.ts       tests de la raíz
        ├── app.device.ts     tests en dispositivo real
        ├── auth/
        │   └── login.ts      pantalla de acceso
        ├── dashboard/
        │   └── dashboard.ts  Inicio: métricas del mes, avisos y últimos pedidos
        ├── catalog/
        │   ├── products.ts        lista de productos con orden, acciones y filtros
        │   ├── product-detail.ts  detalle de producto con estado y acciones
        │   ├── product-form.ts    alta de producto
        │   ├── product-status.ts  estados, tonos y selector nativo de estado
        │   └── product-publication-dialog.ts  anuncio para Revolico (copiar campos)
        ├── orders/
        │   ├── orders.ts          lista de pedidos
        │   ├── order-detail.ts    detalle y cambio de estado
        │   └── order-form.ts      alta de pedido
        ├── wholesale/
        │   ├── offers.ts          lista de ofertas mayoristas
        │   └── offer-detail.ts    detalle de oferta
        ├── directory/
        │   ├── customers.ts       lista de clientes
        │   ├── customer-form.ts   alta de cliente
        │   ├── directory.ts       listas de proveedores y canales
        │   └── directory-form.ts  alta de proveedor o canal
        ├── scammers/
        │   ├── scammers.ts        lista de reportes con búsqueda
        │   ├── scammer-detail.ts  detalle del reporte
        │   └── scammer-form.ts    alta de reporte
        ├── commissions/
        │   └── commissions.ts     comisiones por moneda y estado (solo lectura)
        ├── finance/
        │   ├── finance.ts         finanzas del mes y movimientos
        │   └── expense-form.ts    alta de gasto
        ├── ui/                    tarjetas, pills, chips, campos, estados de carga/vacío
        └── core/
            ├── supabase.client.ts       cliente único de Supabase
            ├── session-storage.ts       sesión persistida en AsyncStorage
            ├── auth.service.ts          sesión y cierre de sesión
            ├── login-guard.ts           bloqueo por intentos fallidos y timeout de acceso
            ├── dashboard.ts             resumen del Inicio (función pura)
            ├── dashboard.service.ts     resumen desde la réplica local
            ├── catalog.service.ts       productos (lectura local y alta)
            ├── orders.service.ts        pedidos (lectura local, alta y cambio de estado)
            ├── order-state.ts           estados y transiciones válidas
            ├── customers.service.ts     clientes (lectura local y alta)
            ├── directory.service.ts     proveedores y canales (con red y alta)
            ├── wholesale.service.ts     ofertas mayoristas (lectura local)
            ├── wholesale-display.ts     textos de precios y comisiones
            ├── scammer.service.ts       estafadores (lectura local y alta)
            ├── commissions.service.ts   comisiones (lectura con red)
            ├── finance.service.ts       finanzas (con red) y alta de gastos
            ├── finance.ts               cálculos de finanzas (función pura)
            ├── commission.ts            comisión por línea (función pura)
            ├── currency.ts              monedas USD/CUP sin conversión
            ├── forms.ts                 utilidades de formularios
            ├── image-cache.ts           caché de imágenes del teléfono
            ├── product-publication.ts   campos del anuncio y nombres SKU-n.ext (funciones puras)
            ├── product-images.ts        resultados y avisos de la descarga a galería
            ├── product-images.service.ts  guarda imágenes en el álbum «Gestor de Ventas»
            ├── models/                  tipos de producto, pedido, comisión, mayorista y estafador
            └── offline/
                ├── local-store.ts       interfaz de la réplica local
                ├── sqlite-store.ts      implementación en SQLite
                └── sync.service.ts      sincronización y cola de cambios
```

## Seguridad y privacidad

- **Datos personales de terceros:** los reportes de estafadores incluyen nombres, teléfonos,
  direcciones, detalles y quién reportó. El repositorio es público, pero esos datos viven en
  Supabase y en la copia local SQLite del dispositivo, nunca en el código. La app no permite
  publicar ni compartir esos datos.
- **Autorización:** la seguridad depende de las políticas **RLS** de Supabase. La app usa la
  publishable key; la key `service_role` nunca debe incluirse en la app.
- **Sesión:** el token de Supabase se guarda en `AsyncStorage`, que **no está cifrado** (riesgo
  conocido; mejora propuesta: `expo-secure-store`).
- **Bloqueo de acceso:** el bloqueo de 20 minutos tras 5 fallos es local del dispositivo; no
  sustituye los límites de intentos de Supabase Auth.
- **Copia local:** la base SQLite está en el almacenamiento privado de la app, sin cifrado
  adicional.
- **Secretos:** no guardes PATs, contraseñas, tokens ni claves `service_role` en el repositorio ni
  en la app.

## Limitaciones conocidas

- **Edición y borrado:** la app solo crea registros y permite cambiar el estado de pedidos y de
  productos; no edita ni borra productos, pedidos, clientes, proveedores, canales, estafadores,
  ofertas ni gastos.
- **Altas sin conexión:** no están soportadas; solo los cambios de estado de pedidos y productos se
  encolan sin red.
- **Fotos de producto:** se suben, editan y borran solo desde la web; en el teléfono se descargan a
  la galería y se publican a mano en Revolico.
- **Borrados no replicados:** los productos y reportes de estafadores borrados en la web
  (`deleted_at`) no se eliminan del teléfono; la sincronización solo los excluye de las consultas
  nuevas.
- **Proveedor y canales sin red:** sin conexión, el detalle de producto no muestra el nombre del
  proveedor ni los canales porque sus tablas no se copian al teléfono.
- **Oferta sin red:** sin conexión, el detalle de oferta no refleja un proveedor que haya cambiado
  después de la última sincronización.
- **Secciones solo con red:** proveedores, canales, comisiones y finanzas no tienen copia local.
- **Sincronización por marca de tiempo:** usa el `updated_at` más reciente del servidor con 5
  segundos de solape; un reloj muy adelantado o cambios con `updated_at` antiguo podrían saltarse.
- **Cola de cambios:** una mutación que falla 5 veces deja de reintentarse automáticamente y no hay
  interfaz en la app para reencolarla o limpiarla.
- **Listas no virtualizadas:** las listas usan `ScrollView`, por lo que volúmenes grandes de datos
  pueden afectar el rendimiento. El selector de productos del pedido pinta por páginas (30 filas
  y botón «Mostrar más»).
- **Carga local primero:** el catálogo, los clientes y el alta de pedido leen la copia local
  (SQLite) al abrirse y sincronizan en segundo plano, para no esperar a la red.
- **Dependencias:** `npm audit` reporta 3 avisos moderados en dependencias transitivas de Expo.
- **Tests de dispositivo:** los archivos `*.device.ts` requieren emulador o simulador y no se
  ejecutan en `npm test`.

## Estado del proyecto

- **Fases 1–8 implementadas:** Fase 1 (acceso con Supabase y sesión persistente), Fase 4 (catálogo,
  pedidos y modo offline), Fase 5 (mayoristas y estafadores), Fase 6 (rediseño móvil con 5 pestañas,
  Inicio con KPIs y paleta Coral), Fase 7 (altas desde la app), Fase 8 (paridad de productos: orden
  por fecha, estados con color, cambio de estado en cola, anuncio para Revolico y descarga a la
  galería), icono de la app y vínculo con EAS.
- **Ramas en `origin`:**

  | Rama | Estado |
  | --- | --- |
  | `main` | Fase 1 (`9418315`) |
  | `fase-4-app-movil` | Fase 4 (`5a9cac8`) |
  | `fase-5-mayoristas-estafadores` | Código completo fases 5–7 + icono (`bc89d58`) |

- **Verificación:** 38 archivos / 172 tests PASS, `npm run typecheck` sin errores. Alta de pedido
  con selector simple de cliente (con «Crear cliente» en el momento), selector múltiple de productos
  inline con filtro por proveedor, vales de proveedor editables y envío por WhatsApp al crear el
  pedido.
- **Pendiente:** revisión visual final del rediseño en un teléfono físico, fusionar la rama actual
  con `main` y publicar en Google Play (perfil `production`).

## Enlaces

- Repositorio: <https://github.com/danysDeveloper/gestor-ventas-mobile>
- App web: <https://gestorventas.pages.dev/>
- Último APK de vista previa (1.1.5):
  <https://expo.dev/artifacts/eas/X-OPnuzRVIyM3MGeLx1jAS6dS7AF0Nt2P8IOT0yZyYI.apk>
- Build en EAS:
  <https://expo.dev/accounts/danysdeveloper/projects/gestor-ventas-mobile/builds/080e3e9f-d774-440d-ba18-69d437789c56>
