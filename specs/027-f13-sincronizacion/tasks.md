# Tasks: F13 · La sincronización en la interfaz

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md) y [contrato](./contracts/sync-surfaces.md).

## Phase 1: Setup · U0

- [x] T001 [La línea base y las detecciones](./plan.md#tarea-t001--la-línea-base-y-las-detecciones).
## Phase 2: Foundational · U1

- [x] T002 [Marcar la recarga elegida](./plan.md#tarea-t002--marcar-la-recarga-elegida).
- [x] T003 [Copia y fechas locales](./plan.md#tarea-t003--copia-y-fechas-locales).
- [x] T004 [Las seis líneas y sus familias](./plan.md#tarea-t004--las-seis-líneas-y-sus-familias).
- [x] T005 [Avisos activos y fixture del estado](./plan.md#tarea-t005--avisos-activos-y-fixture-del-estado).
- [x] T006 [Toasts por episodio, fuera de React](./plan.md#tarea-t006--toasts-por-episodio-fuera-de-react).
- [x] T007 [Guarda condicional del documento](./plan.md#tarea-t007--guarda-condicional-del-documento).
- [x] T008 [Leer el motor y descargar su archivo](./plan.md#tarea-t008--leer-el-motor-y-descargar-su-archivo).
- [x] T009 [Compuerta de U1](./plan.md#tarea-t009--compuerta-de-u1).
## Phase 3: Superficies · U2

- [x] T010 [Dos diálogos que sólo terminan recargando](./plan.md#tarea-t010--dos-diálogos-que-sólo-terminan-recargando).
- [x] T011 [Época, copia y confirmación dentro del aviso](./plan.md#tarea-t011--época-copia-y-confirmación-dentro-del-aviso).
- [x] T012 [Franja estable, acciones y anuncios](./plan.md#tarea-t012--franja-estable-acciones-y-anuncios).
- [x] T013 [Compuerta de U2](./plan.md#tarea-t013--compuerta-de-u2).
## Phase 4: Shell · U3

- [x] T014 [La segunda línea del pie](./plan.md#tarea-t014--la-segunda-línea-del-pie).
- [x] T015 [Ingresar y cambiar de cuenta a propósito](./plan.md#tarea-t015--ingresar-y-cambiar-de-cuenta-a-propósito).
- [x] T016 [Ciclo de vida de los dos vigías](./plan.md#tarea-t016--ciclo-de-vida-de-los-dos-vigías).
- [x] T017 [Componer la raíz, el shell y los estilos](./plan.md#tarea-t017--componer-la-raíz-el-shell-y-los-estilos).
- [x] T018 [Compuerta de U3](./plan.md#tarea-t018--compuerta-de-u3).
## Phase 5: Salir · U4

- [x] T019 [Pregunta como decisión, no como cierre de sesión](./plan.md#tarea-t019--pregunta-como-decisión-no-como-cierre-de-sesión).
- [x] T020 [Cablear «Salir», espera, nota y foco](./plan.md#tarea-t020--cablear-salir-espera-nota-y-foco).
- [x] T021 [E2E de salida y respuestas de sincronización](./plan.md#tarea-t021--e2e-de-salida-y-respuestas-de-sincronización).
- [x] T022 [Compuerta de U4 y tren de entrada en servicio](./plan.md#tarea-t022--compuerta-de-u4-y-tren-de-entrada-en-servicio).
## Phase 6: Red · U5

- [x] T023 [Page Objects, respuesta por omisión y observación durante toda la prueba](./plan.md#tarea-t023--page-objects-respuesta-por-omisión-y-observación-durante-toda-la-prueba).
- [x] T024 [Estados, toasts, reloj y regiones vivas](./plan.md#tarea-t024--estados-toasts-reloj-y-regiones-vivas).
- [x] T025 [Cuenta distinta, inercia y copia antes de recargar](./plan.md#tarea-t025--cuenta-distinta-inercia-y-copia-antes-de-recargar).
- [x] T026 [Época, sesión, pestaña vieja y rechazos](./plan.md#tarea-t026--época-sesión-pestaña-vieja-y-rechazos).
- [x] T027 [Beforeunload y recargas elegidas](./plan.md#tarea-t027--beforeunload-y-recargas-elegidas).
- [x] T028 [Compuerta de U5 y de la red congelada](./plan.md#tarea-t028--compuerta-de-u5-y-de-la-red-congelada).
## Phase 7: Polish · U6

- [x] T029 [Documentar los dueños y cómo probarlos](./plan.md#tarea-t029--documentar-los-dueños-y-cómo-probarlos).
- [x] T030 [Compuerta final y entrega verificable](./plan.md#tarea-t030--compuerta-final-y-entrega-verificable).

**Cómo se entregó (2026-12-25):** en dos PR, #131 y #132, antes que el shell de F10b. Los ajustes están en [plan.md](./plan.md#ajustes-del-2026-12-24-al-implementar-la-primera-parte). F10b muda `watch-sync.ts`, `SyncNotices`, la línea del pie y los diálogos a `Shell`, `AppRoot` y `startTaller`. Queda para el usuario la pasada con lector de pantalla.
