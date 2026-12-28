# Feature: Fase 5 — Mayoristas y estafadores en la app móvil

**Status:** En desarrollo, rama `fase-5-mayoristas-estafadores` (desde `fase-4-app-movil`).
**Route:** ODD Critical (Large + datos personales de terceros en «Estafadores»).
**Risk:** lectura de PII de personas reportadas en un teléfono. Sin escritura.
**Blast radius:** solo la app móvil; ningún cambio en Supabase, en la web ni en la base.
**Rollback:** descartar la rama. No toca datos del servidor.

## Specs

### S5.0 Alcance
Solo lectura, igual que el catálogo y los pedidos. La app no crea, edita ni borra reportes
ni ofertas: eso se hace en la web. La app no puede publicar ni compartir esos datos.

- **S5.1 Lista de ofertas mayoristas** con nombre, proveedor, tipo (Normal/Importación),
  estado (Activa/Pausada) y una línea de precio. Textos exactos:
  «No hay ofertas mayoristas», «No se pudieron cargar las ofertas».
- **S5.2 Detalle de oferta** con foto, descripción, notas, unidades por empaque y unidad
  base (solo ofertas normales), escalones de precio con el formato de la web
  («0.85 USD / 10 000 CUP - De 50 a 100») y la comisión («Comisión 10%»).
  Para importación: precio del contenedor en USD y/o CUP.
- **S5.3 Lista de estafadores** con búsqueda local por nombre, teléfono, dirección,
  detalles o quién reportó. Cada fila: nombre, teléfonos, dirección, quién reportó y
  fecha dd/mm/aaaa. Textos: «No hay reportes», «No hay reportes que coincidan con la
  búsqueda», «No se pudieron cargar los reportes».
- **S5.4 Detalle de reporte** con nombre, teléfonos, dirección, detalles, quién reportó
  y fecha. Sin acciones de escritura.
- **S5.5 Offline.** Las ofertas, sus escalones y los reportes se copian a SQLite y se
  leen de ahí. Sincronización por `updated_at`, igual que el resto (S4.3).
- **S5.6 Seguridad.** Solo la publishable key. Los datos salen de Supabase con RLS.
  No se escriben teléfonos ni nombres en logs.

Aceptación de cada S: test que renderiza la pantalla o prueba la función pura.

## Tasks

- [x] **T1 (S5.0):** modelos puros de oferta y reporte, con tests.
- [x] **T2 (S5.1, S5.2):** formato de precios y comisión igual que la web, con tests.
- [x] **T3 (S5.5):** tablas locales `wholesale_offers` y `scammers`, y su sincronización.
- [x] **T4 (S5.1):** pantalla de lista de ofertas.
- [x] **T5 (S5.2):** pantalla de detalle de oferta con fotos.
- [x] **T6 (S5.3):** pantalla de estafadores con búsqueda.
- [x] **T7 (S5.4):** pantalla de detalle de reporte.
- [x] **T8:** pestañas nuevas en la raíz y tests de la navegación.

## Execution Plan

1. Escribir modelos y formatos con sus tests (T1, T2).
2. Extender `LocalStore` y `SqliteStore` (T3).
3. Añadir la descarga de ofertas, escalones y reportes en `SyncService` (T3).
4. Escribir servicios de lectura sobre la réplica local.
5. Escribir las cuatro pantallas y unirlas en `app.ts` (T4–T8).
6. `npm run typecheck` y `npm test`; exportar el bundle de Android.

## Log

- **L1 (2026-12-27, usuario):** «podemos poner los cambios de la fase 4 en una rama para que crees
  otra rama y comiences a desarrollar la fase 5?». Eligió «Mayoristas y estafadores en la app
  móvil», en rama nueva desde `fase-4-app-movil`.
- **L2:** rama `fase-5-mayoristas-estafadores` creada. Fase 4 commit `5a9cac8` en
  `fase-4-app-movil`.
- **L3:** T1–T8 hechos en la misma sesión. Solo lectura: no hay crear, editar ni borrar.
  Las ofertas se guardan en SQLite junto a sus escalones (JSON completo, se rehace al
  cambiar `updated_at` de la oferta). Los reportes se guardan como `Scammer` mapeado.
  `npm run typecheck` exit 0; `npm test` 48 tests en 16 archivos, exit 0;
  `npx expo export --platform android` exit 0. No probado en emulador ni teléfono.
  Sin commit: los cambios esperan revisión.
