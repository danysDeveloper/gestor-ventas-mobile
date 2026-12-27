# Feature: app móvil de Gestor de Ventas (Fase 4)

**Status:** Código de M1–M4 hecho y M5 a medias (README sí, APK no). Sin commit desde el M1.
**Risk:** critical (auth, datos financieros, datos personales, offline).
**Rollback:** repo nuevo; borrar la carpeta `gestor-ventas-mobile` no afecta a la web ni a Supabase.

## Log

- **L1 (2026-12-27, usuario):** «si» — autoriza empezar la Fase 4 con Angular Native (ng-native) en
  `C:\Users\DanysDev\projects\gestor-ventas-mobile`, repo hermano de `gestor-ventas`.
- **L2 (2026-12-27):** el primer `create-expo-app` se cortó por timeout y dejó truncado el binario
  `@oxc-angular/binding-win32-x64-msvc` (5,1 MB en vez de 9,9 MB). Todos los tests fallaban con
  «Cannot find native binding». Se reinstaló ese paquete y los tests cargan.
- **L3 (2026-12-27):** el cliente Supabase se crea al importar el módulo y en Node no existe
  AsyncStorage; `vitest.setup.ts` lo sustituye por uno en memoria.
- **L4 (2026-12-27):** M1 hecho. `npm run typecheck` exit 0; `npm test` 3 tests, exit 0.
  No se probó en emulador ni dispositivo. Commit `9418315`.
- **L5 (2026-12-27):** M2 hecho. `CatalogService` solo lee: `products`, `product_channels`,
  `suppliers`, `channels`, y `storage.createSignedUrls` con 1 hora de validez. Las imágenes se
  copian a la caché del teléfono con `expo-file-system/legacy`. Pantallas: lista (`app-products`)
  y detalle (`app-product-detail`), con navegación por señal en `app.ts`.
  `npm run typecheck` exit 0; `npm test` 11 tests, exit 0. No se probó en emulador ni dispositivo.
- **L6 (2026-12-27, noche):** el usuario pide terminar la app sin parar, sin commit ni push, y
  dejar un informe en `.md`. Hechos M3 (pedidos), M4 (offline con `expo-sqlite` y NetInfo) y
  M5 parcial (`app.json`, `eas.json`, README, `expo prebuild`). `expo export --platform android`
  exit 0 (bundle Hermes 5.1 MB). `gradlew assembleRelease` exit 1: sin Android SDK y timeout al
  bajar Gradle 9.4.1. Revisión aplicada: dependencia win32 fuera de `package.json`, índice de
  ítems, `getProduct`, tope de 5 intentos en la cola, marca de sincronización con solape,
  error de red cuando no hay caché, promesa compartida en `syncAll`.
  `npm run typecheck` exit 0; `npm test` 27 tests, exit 0. Informe: `INFORME-2026-12-27.md`.

## Contexto

La web (`gestor-ventas`) cubre catálogo, pedidos, comisiones, finanzas, mayoristas y estafadores.
La app móvil de la Fase 4 debe dar lectura y escritura offline con la misma base Supabase.
Plan original: `gestor-ventas/odd/tasks/gestor-ventas.md` (Fase 4).

## Stack

- Angular 22 standalone + signals, zoneless, Angular Native `0.34` sobre Expo SDK 58.
- Supabase JS (`@supabase/supabase-js`) con sesión en `@react-native-async-storage/async-storage`.
- SQLite local con `expo-sqlite` para la réplica offline y la cola de cambios.
- Tests con Vitest sobre la capa nativa falsa (`npm test`) y `npm run typecheck`.

## Specs

### M1 — Base y acceso

- **S1.1** El proyecto arranca con `npm start` (Metro) sin errores de configuración, sobre Expo SDK 58.
  Aceptación: `npm run typecheck` y `npm test` terminan con exit 0.
- **S1.2** Cliente Supabase único en `src/app/core/supabase.client.ts`, con `supabaseUrl` y
  `supabaseAnonKey` desde `src/environments/environment.ts`. Nunca se usa la `service_role` key.
  Aceptación: el archivo contiene solo la publishable key y el cliente se crea una vez.
- **S1.3** La sesión persiste entre arranques en AsyncStorage y se refresca sola.
  Aceptación: hay un test que comprueba que el cliente guarda y lee la sesión con el adaptador propio.
- **S1.4** Pantalla de acceso con correo y contraseña. Textos exactos: título «Gestor de Ventas»,
  botón «Entrar», error «Correo o contraseña incorrectos», error de red «No se pudo conectar».
  Aceptación: test con `render(Login)` que escribe credenciales, pulsa «Entrar» y ve el error
  correspondiente cuando el servicio falla.

### M2 — Catálogo de solo lectura

- **S2.1** Lista de productos con nombre, SKU, precio y estado.
- **S2.2** Detalle de producto con datos, proveedor y canales.
- **S2.3** Imágenes con URL firmada y caché local en el sistema de archivos.

### M3 — Pedidos

- **S3.1** Lista de pedidos con estado, cliente y total.
- **S3.2** Detalle de pedido con ítems y cambio de estado permitido.

### M4 — Offline

- **S4.1** Réplica SQLite de productos, pedidos y clientes.
- **S4.2** Cola de mutaciones persistentes que se reintenta al volver la red.
- **S4.3** Sincronización por `updated_at` y última escritura gana.

### M5 — Cierre

- **S5.1** APK de Android instalable (build local o EAS).
- **S5.2** README con pasos de build y configuración.

## Tasks

- [x] **T1 (S1.1):** verificar el esqueleto del template y sus comandos.
- [x] **T2 (S1.2):** crear entorno, cliente Supabase y su adaptador de almacenamiento.
- [x] **T3 (S1.3):** sesión persistente y guard de rutas.
- [x] **T4 (S1.4):** pantalla de acceso con su servicio y tests.
- [x] **T5 (S2.x):** catálogo leído de Supabase, con proveedor, canales, URLs firmadas y copia local de las imágenes.
- [x] **T6 (S3.x):** pedidos: lista, detalle y cambio de estado con las transiciones de la web.
- [x] **T7 (S4.x):** réplica SQLite, cola de cambios con reintento y sincronización por `updated_at`.
- [ ] **T8 (S5.x):** README hecho; APK no generado (falta Android SDK y la descarga de Gradle falla por red).

## Execution Plan

1. Verificar el template: `npm test`, `npm run typecheck`.
2. Instalar `@supabase/supabase-js` y `@react-native-async-storage/async-storage`.
3. Escribir el cliente y el adaptador de sesión, con test.
4. Escribir la pantalla de acceso y el servicio de auth, con test.
5. Mostrar la pantalla de acceso como raíz hasta tener sesión, y la lista de productos después.
