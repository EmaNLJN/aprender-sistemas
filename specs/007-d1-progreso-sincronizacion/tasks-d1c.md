# Tasks: D1c · El cliente v2 del progreso

**Input**: `specs/007-d1-progreso-sincronizacion/` (`spec.md`, [plan-d1c.md](./plan-d1c.md), [research-d1c.md](./research-d1c.md), [data-model-d1c.md](./data-model-d1c.md), [contracts/sync-client-d1c.md](./contracts/sync-client-d1c.md) y [quickstart-d1c.md](./quickstart-d1c.md))

## Phase 1: Setup

- [x] T001 Línea base, detecciones B1 a B10 e inventario de E2E para aprobar (plan-d1c.md §0)

## Phase 2: Foundational (bloquea las historias)

- [x] T002 [P] `wellFormed` y `sha256Hex` en `frontend/src/shared/lib/`
- [x] T003 Operaciones, estado, topes, textos y UUID en `frontend/src/features/progress-sync/model/`
- [x] T004 Filas, contexto y traducción de la forma v1 a operaciones (`diff-progress.ts`)
- [x] T005 De las filas a la forma v1 y el delta en la copia (`apply-rows.ts`, `merge-areas.ts`)
- [x] T006 La cola (`queue.ts`)
- [x] T007 El espacio de la cuenta y sus registros (`account-space.ts`, `sync-records.ts`)
- [x] T008 La importación del v1 y la nueva corrección (`v1-import.ts`, `reevaluate.ts`)
- [x] T009 Compuerta de U1
- [x] T010 El transporte (`frontend/src/features/progress-sync/api/sync-transport.ts`)
  - **Requisito (2026-12-23).** `sendBatch`, y la lectura de la foto fuera del arranque, necesitan un tiempo máximo: el motor manda un pedido a la vez y uno que nunca responde lo deja sin sincronizar hasta recargar. Al vencer, devuelve `offline`.
- [x] T011 El motor, su contexto de React y la API pública (`create-progress-sync.ts`, `index.ts`)
  - **Pendientes resueltos (2026-12-23).** (1) Si la foto del arranque responde 403 `account_disabled`, o es de otra cuenta, `status` queda en `null` y no en `synced`. (2) `discardEpochCopy()` y `dismissEpochChange()` antes del arranque no hacen nada. (3) Después de `afterSignOut('discard')` los cambios no se encolan y lo que escriben los almacenes queda en memoria; con `keep` se siguen encolando. (4) La marca del v1 se escribe antes de enviar la importación y sólo se quita ante una negativa segura: desde la primera que pudo llegar al servidor, las claves v1 no se le ofrecen a otra cuenta.
  - **No es un defecto: un cambio adelanta un reintento sin `Retry-After`.** R7 sólo declara piso al `Retry-After` (FR-076), FR-063 pide enviar poco después de un cambio y el ritmo queda dentro del de un taller sano: la pausa de 2 s, el máximo de 10 s y los 60 pedidos por minuto. Lo afirma `send-schedule.spec.ts`.
  - **Anotado (revisión de U2).** `MAX_BATCH_BYTES` sigue en 1,5 MiB: bajarlo a 256 KiB acortaría los envíos en una red lenta, pero `nextBatch` nunca manda una operación que sola pasa el tope, y habría que permitirlo antes. `refusalOf` y `retryAfterOf` de `sync-transport.ts` repiten a `shared/api/http/api-client.ts`: exportarlos cuando F11a esté en `master`.
  - **Límite: pedidos de más de 60 s.** Las reglas de R5 suponen que un pedido llega o se pierde dentro de `REQUEST_TIMEOUT_MS`. No vale para un envío con `keepalive` (`pagehide`) ni si el servidor sigue procesando un pedido que el cliente abandonó. Ventana: que ese pedido se aplique más de 60 s después de salir, o después de que la pestaña supo que falló; entonces puede pisar lo escrito después.
  - **Para F13.** `status` puede quedar en `null` después del arranque (403 `account_disabled` u otra cuenta). «Salir» puede tardar hasta 120 s: espera el pedido en curso (hasta 60 s) y, si respondió, envía lo que queda (otros 60 s por lote).
- [x] T012 Compuerta de U2

## Phase 3: User Story 2 - Trabajo en dos dispositivos y todo converge (Priority: P1)

- [x] T013 [P] [US2] La vinculación del almacenamiento (`shared/lib/progress-storage.ts`, `versioned-storage.ts`)
- [x] T014 [US2] Las entidades exportan su clave y su parser; la guarda R4 admite el armado
- [x] T015 [US2] La versión publicada, el contexto real y los adaptadores (`frontend/src/app/progress-sync/`)
  - **Requisito (2026-12-23).** `labStore.applyImport` durante una ejecución reemplaza los registros: el que `lab.js` guarda antes del `await` queda huérfano y el `solvedAt` que escribe después se pierde. El adaptador no puede aplicar así mientras hay una ejecución en curso.
- [x] T016 [US2] El motor único y la etapa `progressStage`
  - **Pendiente para esta unidad (revisión de U2).** Después de cada respuesta hay que proyectar en los almacenes las filas de los campos que salieron de la cola, aunque la respuesta no las traiga de nuevo: un dispositivo que perdió una fusión puede seguir mostrando su texto hasta el próximo arranque. Sin pisar lo rechazado, que F13 conserva en los almacenes.
  - **Pendiente para esta unidad (revisión de U2).** Dos documentos de la misma cuenta importando el v1: si el que puso la marca recibe una negativa segura (un 429, por ejemplo) después de que el otro ya importó, la quita. Sólo importa si además quedó algo en las claves v1.
- [x] T017 [US2] La etapa en `main.tsx` y `load-order-check`, `afterPublish` y `boot-check`
- [x] T018 [US2] Compuerta de U3

## Phase 4: User Story 1 - Mi progreso de hoy llega a mi cuenta sin perder nada (Priority: P1)

- [x] T019 [US1] El armado de `progress-backup` con D1c (`frontend/src/app/progress-backup/with-progress-sync.ts`)
  - **Requisito (revisión de F8, 2026-12-24).** Dos «Borrar todo» de la misma pestaña se pueden solapar: el alumno sale de Método con el primero enviado, vuelve y confirma otro. Uno da 200 y el otro 409, y el último aviso dice «No se borró nada de este navegador» cuando esta pestaña acaba de borrar. `exclusive` tiene que rechazar el segundo también si el primero empezó en una página que ya se desmontó.

## Phase 5: User Story 3 - En una computadora compartida no se mezclan las cuentas (Priority: P1)

- [x] T020 [US3] El puerto de «Salir» (`frontend/src/features/sign-in/model/sign-out.ts`, sus dos llamadores y `AccountRoot`)
  - **Anotado (revisión de U2).** Lo que se escribe mientras viaja `POST /api/auth/logout`, después de un envío completo, lo borra el `discard` automático sin avisar.
- [x] T021 [US3] El número de intentos vuelve a la revisión (D1c-6)
- [x] T022 [US3] Compuerta de U4

## Phase 6: User Story 4 - Trabajo sin conexión y no pierdo nada (Priority: P2)

- [x] T023 [US4] El doble de la API sincroniza y `StorageControl` traduce al espacio (`qa/e2e/fixtures/`)
- [x] T024 [US4] Las ediciones de E2E aprobadas por el usuario, una por commit
- [x] T025 [US4] Los E2E de D1c (`qa/e2e/specs/progress-sync.spec.ts`)
- [x] T026 [US4] Compuerta de U5

## Phase 7: Polish

- [x] T027 Documentación: `docs/architecture.md`, `qa/AGENTS.md` y `AGENTS.md`
- [x] T028 Cierre: checks, tamaño, `api:sync:check` y `api:import:check` con permiso, y la verificación a mano de FR-086
