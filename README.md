# Gestor de Ventas · app móvil

App de Android e iOS del Gestor de Ventas. Angular 22 con Angular Native sobre Expo SDK 58.
Lee y escribe en la misma base Supabase de la web.

## Qué hace

- Acceso con correo y contraseña. La sesión queda guardada en el teléfono.
  Tras 5 contraseñas incorrectas seguidas, el acceso se bloquea 20 minutos.
- Inicio: ventas, pedidos y comisiones del mes, stock bajo y últimos pedidos.
- Catálogo: lista con buscador y filtros, y detalle con precio, comisión, proveedor,
  canales y foto.
- Pedidos: lista con buscador y filtros por estado, detalle con ítems y cambio de estado
  (solo los cambios válidos).
- Mayoristas: ofertas con buscador y filtros, precios por escalón, empaque y comisión
  (solo lectura).
- Más: clientes (copia local), proveedores, canales, comisiones y finanzas (estos tres
  solo con red), y estafadores. La cabecera vuelve a Más con «‹ Más».
- Comisiones: pendiente y cobrado por moneda, filtro por estado. Solo lectura.
- Finanzas: del mes en curso, cobrado, gastos, neto y movimientos, por moneda.
  Solo lectura: la liquidación y los gastos se hacen en la web.
- Estafadores: reportes con búsqueda por nombre, teléfono, dirección o quién reportó
  (solo lectura). Son datos personales de terceros: no se crean ni se editan aquí.
- Sin conexión: copia en SQLite de productos, pedidos, clientes e ítems. Los cambios de
  estado se guardan y se envían cuando vuelve la red.

## Requisitos

- Node.js 20 o más.
- Para desarrollo: la app **Expo Go** en el teléfono, o un emulador de Android.
- Para compilar el APK: Android SDK con `ANDROID_HOME`, JDK 17 o más, y las variables
  de entorno de Android (`platform-tools`, `build-tools`). O una cuenta de Expo (EAS).

## Configuración

`src/environments/environment.ts` tiene la URL del proyecto Supabase y la publishable key.
Es la misma de la web. Esa key es pública por diseño; la seguridad la da RLS.
**Nunca** pongas la `service_role` key en la app.

## Desarrollo

```sh
npm install
npm start          # Metro: escanea el QR con Expo Go, o pulsa a para el emulador
npm run android    # abre directo en el emulador de Android
npm test           # tests en Node, sin emulador
npm run typecheck
```

Los tests con las vistas nativas de verdad (en un emulador) son aparte y tardan:

```sh
npx vitest --project android
```

## Compilar el APK

### Opción 1: local, con Android SDK

```sh
npx expo prebuild --platform android
cd android
./gradlew assembleRelease        # Windows: gradlew.bat assembleRelease
```

El APK queda en `android/app/build/outputs/apk/release/app-release.apk`.
Para que Expo Go no sea necesario en desarrollo: `npx expo run:android`.

El APK de release sin firma propia usa la clave de debug si no hay `keystore`
configurado. Para publicarlo, crea una keystore y pásala por `gradle.properties`
o por EAS.

### Opción 2: EAS (en la nube, sin Android SDK local)

```sh
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```

`eas.json` ya define `preview` (APK) y `production` (AAB para Play Store).
Cambia `android.package` en `app.json` si publicas con otro identificador.

## Estructura

```
src/app/
  app.ts                     raíz: acceso, 5 pestañas, Más y detalle
  auth/login.ts              pantalla de acceso
  dashboard/dashboard.ts     Inicio: números del mes y avisos
  directory/customers.ts     lista de clientes
  directory/directory.ts     proveedores y canales
  ui/                        tarjeta, pill, chips y estado vacío
  catalog/products.ts        lista de productos
  catalog/product-detail.ts  detalle de producto
  orders/orders.ts           lista de pedidos
  orders/order-detail.ts     detalle y cambio de estado
  wholesale/offers.ts        lista de ofertas mayoristas
  wholesale/offer-detail.ts  detalle de oferta
  scammers/scammers.ts       reportes de estafadores con búsqueda
  scammers/scammer-detail.ts detalle de reporte
  core/
    supabase.client.ts       cliente Supabase único
    auth.service.ts          sesión y errores de acceso
    catalog.service.ts       catálogo (lee de la réplica local)
    orders.service.ts        pedidos y cambio de estado
    wholesale.service.ts     ofertas mayoristas (lectura)
    wholesale-display.ts     textos de precios y comisiones
    scammer.service.ts       reportes de estafadores (lectura)
    dashboard.ts             resumen del Inicio (función pura)
    dashboard.service.ts     resumen desde la réplica local
    customers.service.ts     clientes (lectura)
    directory.service.ts     proveedores y canales (lectura)
    order-state.ts           estados y transiciones válidas
    image-cache.ts           imágenes en la caché del teléfono
    offline/
      sqlite-store.ts        réplica en SQLite
      sync.service.ts        sincronización y cola de cambios
```

## Cómo funciona lo offline

1. Al abrir una lista, la app intenta bajar lo que cambió en el servidor
   (`updated_at` mayor que la última sincronización) y lo guarda en SQLite.
2. La pantalla siempre lee de SQLite, así que se ve igual con o sin red.
3. Un cambio de estado se escribe primero en SQLite y se encola.
4. La cola se envía al momento si hay red, y se reintenta cuando NetInfo avisa
   de que volvió la conexión. Un pedido con cambio pendiente no se pisa con la
   copia del servidor.
5. Las imágenes se guardan en la caché de archivos la primera vez.

## Limitaciones conocidas

- Los productos borrados en la web no desaparecen del teléfono hasta que se limpia
  la réplica (no hay marcas de borrado en la sincronización).
- Sin red, el detalle no muestra el nombre del proveedor ni los canales: sus tablas
  no se copian al teléfono.
- La sincronización usa el `updated_at` más nuevo del servidor como marca, con
  5 segundos de solape; un reloj muy adelantado puede saltarse cambios.
- Estafadores y mayoristas son de solo lectura en la app. Se crean y editan en la web.
- Sin red, el detalle de oferta no muestra el nombre del proveedor si cambió después
  de la última sincronización.
