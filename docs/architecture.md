# Arquitectura y convenciones del taller

Consultá este archivo al cambiar módulos, contratos de progreso o carga de assets. El mapa describe el estado actual del repositorio.

## Mapa de archivos

El front vive en `frontend/src/` por capas; el mapa va por responsabilidad:

| Responsabilidad | Fuentes |
| --- | --- |
| Documento, entrada ESM y arranque | `frontend/src/index.html` (`#app-root`, con «Cargando el taller…» hasta que llega el script), `frontend/src/app/main.tsx` (las hojas en su orden y `startTaller`) y `frontend/src/app/boot/`: `start-taller.tsx` dibuja la raíz y corre las etapas; `boot-stages.ts` las ordena (tokens del enlace, sesión, contenido, progreso y shell); `shell-stage.ts` abre los almacenes, arranca la navegación y avisa lo que hubo que podar; `boot-screens.ts` y `MainScreen.tsx` son las esperas y los errores que ve el alumno; el presupuesto de 20 s que comparte todo el intento y el aviso de que se usa la copia, `#content-copy-notice` (A3). Si algo del arranque falla, `fail-boot.ts` borra la copia del contenido y ofrece «Recargar». `frontend/src/app/content/` da el contenido publicado (`getContent()`) |
| La raíz de React, el shell y el router (F10b) | `frontend/src/app/root/` (`AppRoot.tsx`, los providers, nuqs en `url-state.tsx` y `RegionBoundary`, que limita un error a su región: la página, la cuenta o el taller entero), `frontend/src/app/shell/` (la barra de arriba con el menú, el resumen del progreso en el pie, el selector de idioma, el salto al contenido, los avisos y `shell-state.ts`, lo que el shell lee y escribe del recorrido), `frontend/src/app/router/` (`navigator.ts` es el router propio: dibuja una página por navegación, y `app-navigator.ts`, su instancia) y `frontend/src/app/routes/` (`page-entries.tsx` arma cada página al entrar; `page-engines.ts` abre y refresca los motores de campaña y Sistemas) |
| Cliente de la API y formularios (F11a) | `frontend/src/shared/api/http/` (el cliente sin estado: CSRF, `X-Taller-User`, el reintento del 419 y el resultado discriminado) y `frontend/src/shared/ui/form/` (campos, `describeFailure` como única traducción de una falla de la API y la espera del 429) |
| Sesión, aviso de privacidad y acceso (F11a) | `frontend/src/entities/session/` (el store de la sesión, `fetchSession` y el largo de la contraseña), `frontend/src/entities/privacy-notice/` (el texto, su versión y el diálogo) y `frontend/src/features/sign-in/` («pedir el ingreso», el ingreso, el alta, la reaceptación, el restablecimiento, el pedido del enlace por correo de F11c y «Salir») |
| «Tu cuenta» (F11a) | `frontend/src/pages/account/` y `frontend/src/app/account/AccountRoot.tsx`, que `AppRoot` dibuja fuera de `#main` y de `.app-shell`. La etapa de los tokens recarga el documento si aparece uno en la URL con el taller ya abierto. «Tu cuenta» también cambia la contraseña, descarga los datos y borra la cuenta (F11b; contrato en `specs/015-f11-acceso-cuenta/contracts/account-f11b.md`) |
| Confirmación de la contraseña (F11b) | `frontend/src/features/confirm-password/`: el pedido que confirma la contraseña antes de una acción delicada y el texto de una equivocada |
| Administración (F12a, F12b, F14a y F14b) | `frontend/src/pages/admin/` (la página: las cuentas, las invitaciones por enlace, el diálogo de acción y la contraseña a pedido, sobre `/api/admin` de C3b; con correo, la entrega al invitar, el estado del envío, el paso a enlace y el enlace de recuperación de un alumno, de C3c, que prende `selectMailAvailable` en `pages/admin/model/mail.ts`; y «Uso del taller», las estadísticas de C5: el resumen, los ejercicios, los alumnos, la cola y las ejecuciones, más el uso de una cuenta (`ui/AccountUsage.tsx`), que se abre desde «Cuentas» y «Alumnos» en lugar de la lista, montada y oculta mientras tanto, con gráficos propios en SVG de `model/bar-chart.ts` y `ui/SeriesChart.tsx`) y `frontend/src/app/account/AdminRoute.tsx`, que la monta en `#administracion` (F10b) y mira la sesión: sin el rol, esa dirección muestra el Recorrido. Se abre por su enlace o desde «Tu cuenta»; contratos en `specs/023-f12-administracion/contracts/admin-page.md` y `specs/028-f14-estadisticas-admin/contracts/usage-section.md` |
| Helpers y constantes compartidos, sin reglas de negocio | `frontend/src/shared/lib/`, `frontend/src/shared/config/` |
| Gramática de URL (F2, unidad 5) | `frontend/src/shared/config/url-grammar.ts`: las vistas, la lectura de la query y los enlaces y las reescrituras de URL que usan el router, el laboratorio, la campaña, el Atlas y Sistemas; también la forma de la Biblioteca (`buscar`, `en`, `acceso`, `tipo` y `favoritos`), que el cambio de idioma conserva |
| Puentes entre vistas como datos (F2, unidad 5) | `frontend/src/entities/campaign/bridge.ts` (`campaignMissionContext`, `campaignLinkAccess`, `missionTypeLabel`, `CODE_XP` y `PREDICTION_XP`) y `frontend/src/entities/systems-workshop/bridge.ts` (`workshopMissionIds`, `workshopExerciseRole` y `workshopReturnTarget`): entradas sin estado, que se importan sin abrir almacenes. Fuera de un slice, un módulo de `app/` importa el índice del slice, si es su dueño, o una entrada sin estado; lo hace cumplir la regla R6 de `qa/seams-guard-check.ts` |
| Evidencia de aprobación, interpretación de ejecuciones, fusión de registros, diagnóstico, pista en vivo, selectores, parches y clasificador del revisor | `frontend/src/entities/exercise/` |
| Lectura versionada, respaldo y avisos de carga del progreso | `frontend/src/shared/lib/versioned-storage.ts` (ADR 0003). Dónde persisten los cuatro almacenes lo decide una vinculación que se fija antes de abrirlos (`shared/lib/progress-storage.ts`, D1c): el espacio de la cuenta, o la memoria |
| Cliente v2 del progreso (D1c) | `frontend/src/features/progress-sync/`: el motor sin interfaz (`createProgressSync`), con la cola, el espacio de la cuenta, el envío, la proyección de las filas y la importación. `useProgressSync()` da el motor en React; `currentProgressSync()`, sólo cuando ya corre (sin cuenta es `null`). `frontend/src/app/progress-sync/` lo arma una sola vez (`appProgressSync()`): `store-adapters.ts` le da los cuatro almacenes, `progress-context.ts`, el contenido publicado, y `progress-stage.ts` es la etapa que elige el modo, vincula el espacio y espera la foto. Contrato en `specs/007-d1-progreso-sincronizacion/contracts/sync-client-d1c.md`. Lo que se ve del estado (F13) está en `features/progress-sync/ui/`: el texto de cada estado, la línea del pie, la franja de avisos, los dos diálogos de cuenta y los dos vigías, los toasts y la confirmación al cerrar. El pie dibuja la línea; `frontend/src/app/account/AccountRoot.tsx`, la franja (`SyncNotices.tsx`, con «Ingresar») y los diálogos; `frontend/src/app/shell/watch-sync.ts` arranca los vigías al final de la etapa del shell. La pregunta de «Salir» es de `pages/account` |
| «¿Este progreso es tuyo?» y «Estoy en una computadora compartida» (F11d) | `frontend/src/pages/account/` (`ImportQuestionDialog` y `SharedComputerSection`) y `frontend/src/app/account/shared-computer.ts`, el puerto que borra los datos locales de la cuenta: el espacio de D1c y la copia del contenido de A3 |
| Almacenes del progreso y motores, con suscripción (F2, unidad 1) | Un almacén por clave y un motor por tipo, cada uno un singleton: `routeStore` en `frontend/src/entities/guide/`, `labStore` en `frontend/src/entities/exercise/`, y `campaignEngine` y `systemsEngine` en sus slices. Cada uno expone `changes`, un store de `zustand/vanilla` que lleva sólo la revisión y sube una vez por operación, después de escribir; `routeStore.toggleMark(collection, id)` alterna una marca y guarda una vez: lo usa Proyecto (F4), y F3 y F9 lo reusan para pasos y favoritos; el progreso sigue en su almacén. En React se lee con un selector chico (`useStore(routeStore.changes, (state) => state.revision)`), nunca con el store entero. En `app/`, los valores de cada slice sólo los importan sus dueños (`shell/shell-state.ts`, `lab/lab-api.ts`, `routes/page-engines.ts` y los armados del respaldo y de la sincronización); lo hace cumplir `qa/seams-guard-check.ts` |
| Dibujos isométricos y portada (R1) | `frontend/src/shared/ui/miniature/` (`createStage` proyecta cajas, puertas, cúpulas y personas; una escena es una función que dibuja de atrás para adelante, y `Miniature` la muestra) y `frontend/src/shared/ui/page-hero/`. Las escenas viven con quien las usa: los edificios de los temas, en `frontend/src/pages/lab/ui/scenes/` (`topicPicture` los elige); lo que se puede jugar en un ejercicio, en `frontend/src/pages/lab/ui/exercise/scene/` (`playgroundOf` elige; cada escena separa sus reglas, su panel y su dibujo, que está en `scenes/play/`; viajan en su propio módulo, que pide `usePlaygrounds` ([ADR 0013](adr/0013-escenas-aparte.md)); [spec 036](../specs/036-r2-escenas-jugables/spec.md)), y los mundos, en `frontend/src/entities/campaign/` ([ADR 0012](adr/0012-diseno-miniatura.md)) |
| Biblioteca (F3) | `frontend/src/pages/library/` (`ui`, con `library.css`, y `model`, con el filtro, las etiquetas, el destino del foco y los filtros en la URL) |
| Estilos | `frontend/styles.css` guarda los tokens (`--color-*`, `--paint-*` para los dibujos, `--font-*`, `--text-*`, `--spacing-*` y los demás, con los nombres del `@theme` de Tailwind v4), las reglas globales y las clases base, las que usan dos o más páginas o el shell y una. Las reglas del shell están en `frontend/src/app/shell/shell.css`, que `main.tsx` importa segunda, y cada página tiene su hoja. Un color, un tamaño de letra o una medida nuevos usan un token; los nombres cortos (`--paper`, `--ink`) son alias de los de hoy. Contrato en `specs/024-f10-shell/contracts/stylesheets-f10c.md` |
| Recorrido (F9) | `frontend/src/pages/route/` (`ui`, con `route.css`, y `model`), con el temporizador como módulo de sesión (`model/focus-timer.ts`) |
| Contenido del recorrido y biblioteca | `content/guide/`; tipos, progreso, los selectores de pasos (`model/route-selectors.ts`) y el catálogo de hitos del proyecto (del que sale `MILESTONE_IDS`) en `frontend/src/entities/guide/` |
| Catálogos de contenido | `content/` → `tools/content/` → `build/curriculum.json` → la API (C2, fila siguiente) → la fuente de la API, con la última copia en IndexedDB (`frontend/src/shared/api/content/`, A3) → la compuerta de arranque (`frontend/src/app/boot/`) → `getContent()` (`frontend/src/app/content/`), que sólo lee `app/` y pasa a cada página por props |
| Contenido en MySQL (ADR 0006, C2) | `tools/content/` también escribe `build/curriculum.meta.json` (huellas y claves de etapa) → etapa `curriculum` de `backend/api/Dockerfile` → `content:import` y `backend/api/app/Content/`, con un registro tipado por fila en `app/Content/Record/` (C6) → 20 recursos de sólo lectura (`GET /api/exercises`, `worlds`, `workshops`, `atlas`, `guide` y, desde B2, `harness`, la plantilla de `content/harness/`); los bytes de cada porción los fija el generador, nunca `JsonResource`; desde D1a, cada etapa de taller publica su `id` |
| Ejercicios del recorrido y tipo `Exercise` | sección `lab` de `content/{rust,go}/manifest.yaml` y `content/{rust,go}/exercises/<id>/`; `frontend/src/entities/exercise/model/types.ts` |
| Laboratorio (F7) | `frontend/src/pages/lab/`: `ui` (el mapa, las tres fases del ejercicio, los exploradores, los edificios de los temas y sus hojas `lab-map.css`, `exercise.css` y `quest-explorers.css`), `model` (la sesión del ejercicio elegido, los selectores del mapa y los puentes con la campaña y Sistemas) y `lib` (lo que toca el navegador). `frontend/src/app/lab/lab-api.ts` compone el catálogo, el almacén y el ejecutor sin dibujar, y toma lo que necesita de la página de la entrada sin React `composition.ts`. Lo reutilizable vive más abajo: el catálogo, `labStore`, el diagnóstico y los modelos puros de los exploradores, con su mapa explícito de qué ejercicio tiene cuál (`explorer-kinds.ts`, `lab-explorer.ts` y `quest-explorer.ts`), en `frontend/src/entities/exercise/`; el armado del programa y la ejecución, en `frontend/src/features/run-exercise/` |
| Ejecución contra `/api/runs` (A4) | `frontend/src/features/run-exercise/`: el adaptador `api/api-runs-transport.ts` y la vista previa `api/server-program.ts`; la composición `frontend/src/app/lab/server-execution.ts` y la plantilla del servidor `frontend/src/shared/api/content/harness-holder.ts`; contrato en `specs/017-a4-laboratorio-sandbox/contracts/lab-execution.md` |
| Ejecución de un ejercicio (F7a) | `frontend/src/features/run-exercise/` (el puerto de transporte, el estado y la orquestación); contrato en `specs/021-f7-laboratorio/contracts/run-exercise.md` |
| Ejecutor Go en sandbox (ADR 0005; la API lo usa desde B2, y el laboratorio, desde A4) | `backend/executor/`: `internal/sandbox` (perfiles, argumentos de Docker, fases y barrido), `internal/api` (HTTP interno), `images/` (sandboxes Rust y Go); servicios `executor`, sólo en la red `sandbox`, y `worker-runs` en `docker/compose.yaml` |
| API de ejecuciones (ADR 0006, B2) | `backend/api/app/Runs/` (admisión y cuotas, programa, evidencia, ejecución y filas), `backend/api/app/Progress/` (la cabecera de la cuenta y `AccountLock`), `backend/api/app/Jobs/ExecuteRun.php` y `backend/api/routes/api/runs.php`; el programa y la lectura de la evidencia son puros (FR-038). Contratos en `specs/005-b2-api-ejecuciones/contracts/` |
| Auditoría del currículo (B3) | `backend/api/app/Audit/` y `php artisan curriculum:audit` (reutilizan el armado y la clasificación de B2 sin escribir), el servicio `executor-audit` en la red `audit`, la entrada `qa/curriculum-audit.ts` y los checks `qa/go-warm-cache-check.ts` y `qa/audit-summary-check.ts` (con la superficie en `qa/lib/audit-surface.ts`). Contratos en `specs/020-b3-auditoria-curriculo/contracts/` |
| Progreso y sincronización (ADR 0006, D1a) | `backend/api/app/Progress/` (`Operations`, `Merge`, `Snapshot` y `Sync`) y `backend/api/routes/api/{sync,progress}.php` (`POST /api/sync` y `GET /api/progress`); el módulo puro de fusión en `frontend/src/features/progress-sync/model/`; el fixture compartido `qa/fixtures/shared/merge-cases.json`, que corren Pest y `qa/merge-fixture-check.ts`. Contratos en `specs/007-d1-progreso-sincronizacion/contracts/` |
| Administración y ciclo de vida (ADR 0006, C3b) | `backend/api/app/Admin/` (los cambios de rol y estado con la guardia del último admin, el directorio de usuarios y las invitaciones), `backend/api/app/Accounts/` (`UserData`, la purga, la exportación y el libro de supresiones), `backend/api/app/Jobs/PurgeUserData.php` y `backend/api/routes/api/{admin-users,admin-invitations,export,deletion}.php`. Contratos en `specs/010-c3b-admin-ciclo-de-vida/contracts/` |
| Estadísticas del admin (C5) | `backend/api/app/Stats/` (sólo lectura: `StatsRows`, el único acceso a MySQL, y los lectores de resumen, contenido, cuentas y operaciones), `backend/api/app/Console/{Bench,Commands}/` (la población sintética y la medición), los controladores y pedidos de `app/Http/`, `backend/api/routes/api/admin-stats.php` y `backend/api/config/stats.php`; contrato en `specs/025-c5-estadisticas/contracts/http.md` |
| Importación y reset del progreso (ADR 0006, D1b) | `backend/api/app/Progress/Import/` (la decodificación de la copia v1, la escritura con el SQL de D1a, el libro `progress_imports` y el informe) y `backend/api/app/Progress/Reset/`, con `backend/api/routes/api/{progress-import,progress-reset}.php` (`POST /api/progress/import` y `POST /api/progress/reset`); el fixture compartido `qa/fixtures/shared/import-cases.json`, que corren Pest y `qa/import-cases-check.ts`. Contratos en `specs/007-d1-progreso-sincronizacion/contracts/` (`http-d1b.md` e `import-fixture.md`) |
| Editor CodeMirror 6 | `frontend/src/shared/ui/code-editor/`: el hook `useCodeEditor`, sin adaptador (F7) |
| Atlas | `frontend/src/pages/atlas/` (`ui`, `model`, `lib`) y los conceptos en `content/atlas/` |
| Proyecto (F4) | `frontend/src/pages/project/` (`ui`, con `project.css`, y `model`); el catálogo de hitos, en `frontend/src/entities/guide/model/project-milestones.ts` |
| Desafíos nuevos de campaña | sección `quests` de `content/{rust,go}/manifest.yaml` (la posición en el mundo fija tipo, `kind` y minutos del jefe) |
| Mundos de campaña | `content/campaign/` |
| Reglas, validación y progreso de campaña | `frontend/src/entities/campaign/` |
| Campaña (F6) | `frontend/src/pages/campaign/` (`ui`, con `campaign-page.css`, y `model`, con la sesión del mundo elegido y el filtro) y los selectores, conteos y constantes en `frontend/src/entities/campaign/` |
| Contrato de simulaciones de Sistemas | `frontend/src/entities/systems-simulation/` (`defineModel`, tipos de vista y escena, y `mergeModelGroups`, el registro que une los modelos de los cuatro dominios para la página de Sistemas; F2, unidad 4. `sanitizeScene` sanea la escena de un modelo antes de dibujarla; F5) |
| Modelos de Sistemas | `frontend/src/entities/systems-simulation/models/{lowlevel,infra,play,pc}/` (un archivo por modelo, con `defineModel`) |
| Fichas de los talleres | `content/workshops/` |
| Núcleos Rust/Go de Sistemas | sección `systems` de `content/{rust,go}/manifest.yaml` y una carpeta por núcleo en `content/{rust,go}/exercises/` |
| Sellos y progreso de Sistemas | `frontend/src/entities/systems-workshop/` |
| Sistemas (F5) | `frontend/src/pages/systems/` (`ui`, con `systems.css`, y `model`, con la selección del taller y la parte en la URL) |
| Estado navegable en la URL (F5) | `frontend/src/app/root/url-state.tsx`: `UrlStateProvider`, el `NuqsAdapter` con `history: 'replace'`, y `startUrlStateSync`, que activa la sincronización con el historial al arrancar, no al evaluar el módulo |
| Animaciones | `frontend/src/shared/lib/celebration.ts` |
| Kits ZIP de proyecto | `frontend/src/features/download-project-kit/` (archivos puros y ZIP con fflate), `frontend/src/shared/lib/download-file.ts` y `frontend/src/app/routes/project-kit.ts`, que los une con los borradores del laboratorio |
| Kit del kernel real (E4) | `content/kernel-kit/` (el proyecto de Rust, con seis funciones por completar en `src/tu_kernel.rs`), `tools/content/kernel-kit.ts` (lo empaqueta), `frontend/vite.config.ts` (lo deja en `dist/kits/tu-kernel.zip`) y `frontend/src/pages/lab/ui/map/KernelKit.tsx` (el botón) |
| Respaldo global del progreso: exportar, importar, «Borrar todo» y las ranuras de respaldo (F2, unidad 6) | `frontend/src/features/progress-backup/`: `createProgressBackup` recibe las cuatro áreas (el recorrido y los adaptadores del laboratorio, de campaña y de Sistemas) y devuelve promesas al importar y al borrar (Q4 de F2). `frontend/src/app/progress-backup/` arma la única instancia (`appProgressBackup()`), que usan «Exportar mi progreso» del shell y Método: `progress-areas.ts` adapta las áreas y `server-reset.ts` es el paso del servidor de «Borrar todo» (contraseña, época y `POST /api/progress/reset`). Sólo el 200 de ese pedido habilita el borrado local (F8). `with-progress-sync.ts` lo une al motor de D1c: importar va al servidor, y un «Borrar todo» confirmado limpia el espacio de la cuenta y nunca las claves v1 |
| Método (F8) | `frontend/src/pages/method/`, con `method.css`: la bitácora, el pedido para el tutor, las fuentes, los respaldos y exportar, importar y «Borrar todo» con la contraseña (`ui/ResetDialog.tsx`) |
| Construcción y dependencias | `frontend/vite.config.ts` (su plugin copia los avisos de licencia a `dist/` y empaqueta el kit del kernel), `frontend/tsconfig.app.json`, `package.json`, `package-lock.json`; generador del currículo en `tools/content/` (`npm run curriculum`, validación y `build/curriculum.json`) |
| Servicio web, API y preview: Nginx, PHP-FPM, MySQL y migraciones | `dist/` entero (el HTML, `assets/` y los avisos de licencia); `frontend/Dockerfile`, `compose.yaml` (raíz, incluye `docker/compose.yaml`), `docker/compose.preview.yaml` y `docker/nginx/`: un solo `nginx.conf` para los dos modos, con tres puntos de inclusión en `taller.d/`, y `headers.conf`, que incluye todo bloque con cabeceras propias |
| Modo público (C4, ADR 0009) | `docker/compose.public.yaml` y `docker/public.sh`; `docker/nginx/public/` (las plantillas y el entrypoint que las valida); `docker/backup/` (el respaldo cifrado), `docker/restore.sh` (la recuperación) y `backend/api/scripts/restore-check.sh`. Contratos en `specs/008-c4-exposicion/contracts/`; guía en `docs/operacion-publica.md` |
| Usuarios de MySQL por servicio (C4) | `docker/mysql/` (`db-grants.sql` y `apply-grants.sh`) y la matriz `qa/fixtures/mysql-roles.json`, que comprueba `qa/api-grants-check.ts`. Una tabla nueva entra a las dos en el mismo cambio |
| API Laravel del ADR 0004: rutas, configuración, migraciones, pruebas Pest e imagen PHP-FPM | `backend/api/` (reglas en `backend/api/AGENTS.md`) |
| Identidad y acceso (ADR 0006, C3a) | `backend/api/app/Auth/` (contraseñas, invitaciones, bloqueo y sesiones), `backend/api/app/Http/` (`ApiCode`, `ApiError`, middleware y controladores), `backend/api/routes/api/` (un archivo por característica) y los contratos de `specs/004-c3-identidad-acceso/contracts/` |
| Correo (C3c) | `backend/api/app/Mail/` (la puerta `Mailbox`, el mensaje de texto, el plazo y los registros), `backend/api/app/Jobs/{SendMail,SendPasswordResetLink}.php`, `backend/api/routes/api/{recovery,registration}.php`, el servicio `worker-mail` de `docker/compose.yaml` y los usuarios de MySQL en `docker/mysql/`. Contratos en `specs/011-c3c-correo/contracts/` |
| Comprobaciones e investigación educativa | `qa/*-check.ts`, `qa/lib/`, `qa/fixtures/`, `qa/run-checks.ts`, `qa/research-*.md` |
| Documentación del desarrollo | `AGENTS.md`, `docs/` |
| Planificación con Spec Kit, del backend y del front | `specs/` (una hoja de ruta por épico y una carpeta por feature), `.specify/` (constitución, plantillas, scripts y extensión `bug`) |

## Cómo mantener el orden

- Ubicá cada cambio en su módulo. Separá contenido educativo, modelos puros,
  persistencia, transporte e interfaz; el shell sólo navega y muestra.
- Para ampliar una familia existente, seguí sus prefijos y contratos. Reservá
  `docs/` para documentación de desarrollo y `qa/` para verificaciones y fuentes
  de investigación; los resultados generados siguen excluidos de Git.
- Si una nueva responsabilidad necesita varios archivos, agrupala en una carpeta
  con nombre descriptivo. Agregá un `AGENTS.md` local sólo si tiene reglas propias.
- La secuencia de etapas está en `frontend/src/app/boot/boot-stages.ts`. Evaluar un módulo no arranca
  nada: no lee el almacenamiento, no suma oyentes ni temporizadores (`boot-modules.spec.tsx`). El orden
  en que se abren los almacenes está en un solo lugar, la etapa del shell.
- Los helpers comunes viven en `frontend/src/shared/` (normalización de búsqueda, clon JSON,
  niveles). Antes de escribir uno, buscá si ya existe ahí.
- Al agregar un asset, importalo desde la entrada o la funcionalidad que lo usa para
  que Vite lo procese. No agregues otro empaquetador ni un script de concatenación.
- Editá las fuentes, conservá los avisos de licencia y regenerá los artefactos.
  `dist/` es una salida ignorada, no una fuente para editar o versionar.
- Mantené las versiones y el lockfile sincronizados.
- La salida es `dist/index.html`, dos módulos y una hoja con huella en `dist/assets/`, y los dos avisos de licencia; el contenido llega de la API (A3). El segundo módulo es la administración: `app/account/use-admin-code.ts` la pide con `import()` al abrirla, y nada más nombra `pages/admin`, salvo su hoja (ADR 0011; lo cuida la regla R7 de `qa/seams-guard-check.ts`). El HTML no lleva `<script>` ni `<style>` en línea: la política no los admite (`qa/csp-guard-check.ts`).
  Otro asset nuevo sigue el camino de los avisos: Docker, Nginx, QA y README. Un framework no exige compilar Rust/Go en el host.
- Preferí comandos y rutas portables entre Linux y macOS. Los comentarios siguen la regla de
  «Convenciones» en `AGENTS.md`.
- Excluí credenciales, rutas de máquina, cachés, progreso exportado y estado generado.
  Al agregar una nueva salida o configuración privada, revisá `.gitignore` y
  `.dockerignore`.

## Contratos que hay que preservar

- Conservá IDs de ejercicios, mundos, talleres y objetivos: son referencias del
  currículo y del progreso guardado. Los cambios de formato deben contemplar las
  copias existentes y validar la importación antes de modificar el estado.
- El contenido se edita en `content/` y nunca en `build/curriculum.json`. El orden de cada
  catálogo sale de su manifiesto, nunca del número del ID. El orden de claves de los
  ejercicios lo fija `tools/content/catalogs.ts`. Si un cambio no debe alterar los catálogos,
  `npm run curriculum` deja `build/curriculum.json` con los mismos bytes que antes.
- El currículo actual tiene 305 ejercicios de Esenciales, 100 base, 12 desafíos nuevos de
  campaña y 25 núcleos de Sistemas por lenguaje: 884 ejercicios en total. Hay 4 mundos y
  16 conceptos del Atlas por lenguaje, y 25 talleres de Sistemas compartidos.
  Una ampliación debe actualizar las expectativas del build, QA, interfaz y README.
- DIY es una pestaña del Laboratorio, no un nivel ni un catálogo: `sectionOf`
  (`frontend/src/entities/exercise/model/section.ts`) separa de Esenciales los temas con
  `-essentials-diy-` en su `topicId`. Para la API, la administración y el progreso siguen en Esenciales.
- Un desafío es un ejercicio de un tema con `-essentials-diy-challenges-` (`isChallenge`). Nunca muestra código ni qué
  busca cada caso: la clave `covers` se queda en `content/`, y la solución y el programa con las pruebas se abren
  cuando pasan todos los casos. Los casos salen de `qa/challenges/` (spec 037).
- Separá resultados reales de compilación, simulaciones y etapas manuales. Un
  fallo de transporte o compilación nunca equivale a aprobar una prueba. La regla
  única de aprobación es `hasPassingEvidence` de `frontend/src/entities/exercise`; las
  políticas de lectura, respaldo y fusión del progreso están en el ADR 0003.
- El progreso es de la cuenta: vive en el servidor y en un espacio por cuenta de `localStorage`
  (`taller-v2:<id>:…`). Las claves v1 sólo se leen, y se archivan después de un sí (D1c). Los campos de
  texto de una vista muestran lo que tiene el almacén, que otro dispositivo puede cambiar. Preservá la
  exportación/importación, los logros ya obtenidos y el manejo de almacenamiento
  bloqueado. Las simulaciones no deben otorgar aprobación de código.
- Conservá la interfaz en español, navegación por teclado, foco visible, diseño móvil y
  movimiento reducido. Limpiá listeners, timers, editor y efectos al desmontar una vista.
- El editor y los ZIP funcionan con dependencias empaquetadas, sin CDN. Si cambia
  el transporte o los recursos externos, revisá también la CSP de `docker/nginx/nginx.conf`.

## Clean code y arquitectura de React

- Usá nombres que expresen la intención y funciones con una responsabilidad
  reconocible. Preferí condiciones explícitas y retornos tempranos a anidaciones
  largas; evitá comprimir lógica nueva para que ocupe menos líneas.
- Encapsulá comportamiento detrás de interfaces pequeñas. Separá reglas del
  dominio de detalles de DOM, React, almacenamiento y red. Extraé duplicación
  cuando represente la misma regla; evitá abstracciones para usos hipotéticos.
- Agrupá por funcionalidad: recorrido, laboratorio, atlas, campaña y Sistemas. Los componentes compartidos deben tener uso real en varias
  vistas; evitá carpetas genéricas de utilidades que acumulen responsabilidades.
- Definí entradas y salidas explícitas de cada componente o módulo: imports y props, nunca
  `window`. No mezcles cambios del currículo con una reescritura de UI.
- El código usa TypeScript y ES modules (`export`/`import`).
- Aplicá la convención de **una abstracción principal por archivo** a componentes,
  hooks, contextos y providers: declaralos como `const` con nombre a nivel de módulo,
  hacé coincidir el archivo con ese identificador y ubicá `export default Nombre` al
  final. Componentes, contextos y providers usan PascalCase y sufijos descriptivos;
  los hooks empiezan con `use`. Conservá el nombre canónico al importarlos, porque un
  default técnicamente permite renombrarlo y perder esa trazabilidad.
- Usá exports nombrados en utils, helpers, constants, tipos y módulos con varias
  capacidades públicas del mismo nivel. Un spec normalmente no exporta nada; sólo
  exportá fixtures o helpers de prueba cuando tengan consumidores reales. Si contexto,
  provider y hook conviven como API pública, separalos cuando cada uno merezca archivo
  propio o mantenelos nombrados: la existencia de varios pares elimina el `default`
  inequívoco.
- Mantené el estado cerca de quien lo usa; eleválo cuando haya consumidores
  compartidos. Derivá valores en vez de guardar copias sincronizadas. Tratá props
  y estado como inmutables y mantené el render libre de efectos secundarios.
- Mantené cada componente enfocado en una responsabilidad de interfaz. Un componente
  que reúne reglas de dominio, persistencia, coordinación de efectos y varias regiones
  visuales es un god component: distribuí esas responsabilidades entre componentes,
  hooks y módulos con interfaces pequeñas. La extracción debe crear un seam útil, no
  una cadena de wrappers que sólo traslada código.
- Evitá prop drilling: si un componente intermedio sólo reenvía props, componé con
  `children`, acercá el estado a sus consumidores o definí un provider acotado a esa
  responsabilidad. Las props directas siguen siendo preferibles para relaciones
  cercanas; no reemplaces contratos simples con contexto o estado global.
- Usá eventos para acciones del alumno. Reservá effects para sincronizar con
  sistemas externos, como CodeMirror, timers o almacenamiento, con cleanup y
  dependencias correctas. Evitá efectos para calcular datos que el render puede derivar.
- Preferí composición y variantes explícitas a componentes con muchas props
  booleanas. Cuando un effect mezcle ciclos de vida independientes, varios effects
  implementen una misma responsabilidad o su cableado oculte el render, extraé un
  hook con entradas, salidas y cleanup explícitos. Muchos effects son una señal para
  revisar responsabilidades, no un cupo; no extraigas hooks triviales por conteo.
- Para formas de objetos, props y contratos públicos de TypeScript, preferí
  `interface`. Usá `type` cuando la forma necesite uniones, tuplas, primitivas,
  tipos mapeados o condicionales. Conservá aliases existentes cuando cambiarlos sólo
  produciría ruido; el constructo elegido debe comunicar una diferencia útil.
- Manejá errores de almacenamiento, red e importación en sus límites y mostrá
  una respuesta útil al alumno. No ocultes fallos con defaults que simulen éxito.
- Medí antes de agregar memoización o complejidad por rendimiento. Probá reglas
  y flujos observables con los checks existentes y pruebas específicas de regresión.

Estas reglas se aplican a todo cambio; el
formato es uniforme porque Prettier cubre todo el código propio. Las fuentes y
skills de referencia están en `docs/agent-skills.md`.

## Feature-Sliced Design incremental

Usá Feature-Sliced Design como regla de dependencias y propiedad, no como una
plantilla de carpetas. Usá las capas que el flujo real
necesite: `app` para entrada y providers, `pages` para vistas completas y `shared`
para infraestructura o UI sin reglas de negocio. Abrí slices en `features` para
acciones de valor para el alumno y en `entities` para conceptos de dominio estables
sólo cuando varios consumidores justifiquen ese seam. No agregues `processes` —está
deprecada— ni `widgets` hasta que exista un bloque autónomo que realmente los necesite.
Estado actual: `frontend/src/app` (entrada, arranque, raíz, shell, router y el armado de cada página), `frontend/src/pages/atlas`, `frontend/src/pages/campaign`, `frontend/src/pages/library`, `frontend/src/pages/project`,
`frontend/src/pages/lab`, `frontend/src/pages/method`, `frontend/src/pages/route` y `frontend/src/pages/systems` (las ocho vistas), `frontend/src/pages/account`, `frontend/src/pages/admin`, `frontend/src/features` (`confirm-password`, `download-project-kit`, `progress-backup`, `progress-sync`, `run-exercise` y `sign-in`), las
entidades `exercise` (evidencia, ejecución, fusión de registros, catálogo y `labStore`), `guide`
(`routeStore` y los selectores de pasos), `campaign` y `systems-workshop` (motores y puentes), `systems-simulation`, `session` y `privacy-notice`, y
`frontend/src/shared` (helpers, la gramática de URL, el cliente de la API, los formularios y constantes sin reglas de negocio).

- La dirección permitida es `app → pages → widgets → features → entities → shared`.
  Un módulo sólo importa su propio slice o capas inferiores; dos slices de la misma
  capa permanecen independientes.
- Organizá cada slice por significado de negocio y, cuando haga falta, por segmentos
  de propósito como `ui`, `model`, `api`, `lib` o `config`. Evitá segmentos genéricos
  llamados `components`, `hooks` o `types`, porque ocultan la responsabilidad.
- Exponé una API pública pequeña por slice. Los consumidores externos importan desde
  esa API y no desde archivos internos; dentro del slice, usá imports directos. En
  `shared`, preferí una API por segmento a un barrel global que ensanche el bundle.
  La API del slice puede reexportar como nombrada la abstracción default de un archivo,
  por ejemplo `export { default as AtlasPage } from './ui/AtlasPage'`.
- No crees capas, abstracciones o reexports para usos hipotéticos.

## Lint del front

`eslint.config.ts` suma, sobre las reglas recomendadas de ESLint y de typescript-eslint:

- **React,** en `frontend/src`: `react-hooks` (los hooks y el compilador) y `@eslint-react/eslint-plugin`
  con `recommended-typescript` (claves, `flushSync`, refs y APIs del DOM).
- **Accesibilidad,** en los `.tsx`: `eslint-plugin-jsx-a11y-x` con `recommended`. Es el fork de
  `eslint-plugin-jsx-a11y` que soporta ESLint 10; el original no publica una versión desde 2024. Un `<pre>`
  o una región con nombre (`role="region"`) desplazables pueden llevar `tabIndex={0}`, porque el
  teclado necesita enfocarlos para desplazarlos.
- **Promesas, con tipos** (`projectService`): `no-floating-promises`, `no-misused-promises` y
  `await-thenable`. Una promesa que se lanza sin esperarla se marca con `void`.
- **Una excepción** va en su línea, con `eslint-disable-next-line <regla> -- <motivo>`; una regla no se
  apaga para todo el repo para ocultar un defecto.

El resto de `recommendedTypeChecked` es deuda con su propio PR: el 2026-10-29 daba 240 errores (103 de
`unbound-method` y 81 de `no-unsafe-*`). Prettier formatea JSX y TSX sin plugins, y ESLint no tiene reglas
de formato, así que no hace falta `eslint-config-prettier`; cuando entre Tailwind (F15),
`prettier-plugin-tailwindcss` ordena las clases.

## Complejidad ciclomática y legibilidad

La complejidad ciclomática cuenta caminos linealmente independientes del flujo.
Para JavaScript y TypeScript, la referencia es la regla
[`complexity` de ESLint](https://eslint.org/docs/latest/rules/complexity), con
variante `classic`. También cuentan decisiones expresadas con operadores lógicos,
valores por defecto y encadenamiento opcional; no basta contar los `if`.
La complejidad cognitiva es otra medida, orientada a la dificultad de comprensión:
[definiciones de Sonar](https://docs.sonarsource.com/sonarqube-server/user-guide/code-metrics/metrics-definition#complexity).

El tamaño de un archivo es una señal distinta: la complejidad ciclomática se calcula
por función y no decide si un archivo debe dividirse. Revisá un archivo cuando reúna
responsabilidades que cambian por motivos diferentes, demasiados exports, dependencias
heterogéneas o navegación costosa. Modularizá alrededor de seams con nombre, contrato
y cohesión; una cantidad de líneas aislada no justifica helpers o archivos triviales.

- En funciones nuevas o modificadas, usá **más de 10** como aviso inicial para
  revisar responsabilidades, decisiones y pruebas. Es un criterio local revisable;
  ESLint tiene un máximo predeterminado de 20. `npm run lint` activa el aviso local
  con variante `classic`; las reglas recomendadas de ESLint son errores.
- Medí funciones relevantes de las fuentes, excluyendo bundles, dependencias,
  skills importadas y salidas generadas. Indicá herramienta, versión y variante
  al comparar mediciones; métricas de herramientas distintas pueden diferir.
- Preferí retornos tempranos para reducir anidación. Extraé funciones cuando
  representen una responsabilidad con nombre claro; usá tablas de decisión sólo
  cuando expresen mejor la regla y preserven precedencia, errores y casos límite.
- Evitá dividir una función en helpers triviales, esconder condiciones en
  expresiones compactas o cambiar variantes sólo para mejorar el número.
  Una excepción legible puede justificarse en la revisión con su contrato y pruebas.
- Antes de refactorizar, protegé el comportamiento público. Cubrí resultados de
  las ramas, límites y errores relevantes con expectativas independientes;
  el valor de complejidad no determina por sí solo la cantidad de tests necesarios.
- Informá medición antes/después cuando el motivo del cambio sea la complejidad,
  junto con la mejora de lectura y los checks ejecutados. No reescribas el código
  existente en bloque para cumplir este umbral.

Ejemplo: estas dos versiones tienen complejidad ciclomática **4** según ESLint
`classic`. La segunda facilita la lectura al quitar anidación; no baja la métrica.

```js
// Antes: hay que seguir tres niveles de condiciones.
function puedeEjecutar(estado) {
  if (estado.online) {
    if (estado.codigo) {
      if (!estado.ejecutando) return true;
    }
  }
  return false;
}

// Después: cada impedimento se lee por separado.
function puedeEjecutar(estado) {
  if (!estado.online) return false;
  if (!estado.codigo) return false;
  if (estado.ejecutando) return false;
  return true;
}
```

Son alternativas ilustrativas, no dos declaraciones para copiar juntas ni una
regla nueva del runner. El objetivo sigue siendo código simple y entendible.
