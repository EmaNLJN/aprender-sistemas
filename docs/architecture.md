# Arquitectura y convenciones del taller

Consultá este archivo al cambiar módulos, contratos de progreso, carga de assets
o al migrar una vista a React. El mapa describe el estado actual del repositorio.

## Mapa de archivos

La estructura actual es plana y se organiza por responsabilidad y prefijo:

| Responsabilidad | Fuentes |
| --- | --- |
| Documento, entrada ESM, arranque y adaptadores legacy | `frontend/src/index.html`, `frontend/src/app/main.tsx` (la secuencia de etapas: tokens del enlace, sesión, contenido, progreso y vistas), `frontend/src/app/boot/` (las etapas de los tokens y de sesión, F11a; la compuerta del contenido y la cadena legacy, A2; el presupuesto de 20 s que comparte todo el intento, el aviso de que se usa la copia, `#content-copy-notice`, y el error si las vistas no pueden abrir, que borra la copia para que la recarga pida el contenido de nuevo, A3), `frontend/src/app/content/` (`getContent()`), `frontend/src/app/legacy/` |
| Cliente de la API y formularios (F11a) | `frontend/src/shared/api/http/` (el cliente sin estado: CSRF, `X-Taller-User`, el reintento del 419 y el resultado discriminado) y `frontend/src/shared/ui/form/` (campos, `describeFailure` como única traducción de una falla de la API y la espera del 429) |
| Sesión, aviso de privacidad y acceso (F11a) | `frontend/src/entities/session/` (el store de la sesión, `fetchSession` y el largo de la contraseña), `frontend/src/entities/privacy-notice/` (el texto, su versión y el diálogo) y `frontend/src/features/sign-in/` («pedir el ingreso», el ingreso, el alta, la reaceptación, el restablecimiento y «Salir») |
| «Tu cuenta» y la raíz de la cuenta (F11a) | `frontend/src/pages/account/` y `frontend/src/app/account/`, una raíz de React propia, fuera de `#main` y de `.app-shell`; recarga el documento si aparece un token en la URL con el taller ya abierto. `AccountRoot` le pasa a `AccountMenu` el contenedor de la administración en la prop `administration`. «Tu cuenta» también cambia la contraseña, descarga los datos y borra la cuenta (F11b; contrato en `specs/015-f11-acceso-cuenta/contracts/account-f11b.md`) |
| Confirmación de la contraseña (F11b) | `frontend/src/features/confirm-password/`: el pedido que confirma la contraseña antes de una acción delicada y el texto de una equivocada |
| Administración (F12a) | `frontend/src/pages/admin/` (la página: las cuentas, las invitaciones por enlace, el diálogo de acción y la contraseña a pedido, sobre `/api/admin` de C3b) y `frontend/src/app/account/AdminDialog.tsx` (el contenedor de hoy, que F10 reemplaza por una ruta); se abre desde «Tu cuenta», sólo para admins; contrato en `specs/023-f12-administracion/contracts/admin-page.md` |
| Helpers y constantes compartidos, sin reglas de negocio | `frontend/src/shared/lib/`, `frontend/src/shared/config/` |
| Gramática de URL (F2, unidad 5) | `frontend/src/shared/config/url-grammar.ts`: las vistas, la lectura de la query y los enlaces y las reescrituras de URL que usan `app.js`, el laboratorio, la campaña, el Atlas y Sistemas; también la forma de la Biblioteca (`buscar`, `en`, `acceso`, `tipo` y `favoritos`), que el cambio de idioma conserva |
| Puentes entre vistas como datos (F2, unidad 5) | `frontend/src/entities/campaign/bridge.ts` (`campaignMissionContext`, `campaignLinkAccess`, `missionTypeLabel`, `CODE_XP` y `PREDICTION_XP`) y `frontend/src/entities/systems-workshop/bridge.ts` (`workshopMissionIds`, `workshopExerciseRole` y `workshopReturnTarget`): entradas sin estado que las fuentes legacy importan sin abrir almacenes. Fuera de un slice, una fuente legacy o de `app/` importa el índice del slice, si es su dueño, o una entrada sin estado; lo hace cumplir la regla R6 de `qa/seams-guard-check.ts` |
| Evidencia de aprobación, interpretación de ejecuciones, fusión de registros, diagnóstico, pista en vivo, selectores, parches y clasificador del revisor | `frontend/src/entities/exercise/` |
| Lectura versionada, respaldo y avisos de carga del progreso | `frontend/src/shared/lib/versioned-storage.ts` (ADR 0003). Dónde persisten los cuatro almacenes lo decide una vinculación que se fija antes de abrirlos (`shared/lib/progress-storage.ts`, D1c): el espacio de la cuenta, o la memoria |
| Cliente v2 del progreso (D1c) | `frontend/src/features/progress-sync/`: el motor sin interfaz (`createProgressSync`), con la cola, el espacio de la cuenta, el envío, la proyección de las filas y la importación. Se lee con `useProgressSync()` bajo la raíz de la cuenta y con `currentProgressSync()` en las vistas. `frontend/src/app/progress-sync/` lo arma una sola vez (`appProgressSync()`): `store-adapters.ts` le da los cuatro almacenes, `progress-context.ts`, el contenido publicado, y `progress-stage.ts` es la etapa que elige el modo, vincula el espacio y espera la foto. Contrato en `specs/007-d1-progreso-sincronizacion/contracts/sync-client-d1c.md`. Lo que se ve del estado (F13) está en `features/progress-sync/ui/`: el texto de cada estado, la línea del pie, la franja de avisos, los dos diálogos de cuenta y los dos vigías, los toasts y la confirmación al cerrar. `frontend/src/app/account/AccountRoot.tsx` dibuja la línea, la franja (`SyncNotices.tsx`, con «Ingresar») y los diálogos en `#account-status`, `#sync-notices` y su propia raíz; `frontend/src/app/legacy/watch-sync.ts` arranca los vigías desde `app.js`. F10b los muda al shell. La pregunta de «Salir» es de `pages/account` |
| «¿Este progreso es tuyo?» y «Estoy en una computadora compartida» (F11d) | `frontend/src/pages/account/` (`ImportQuestionDialog` y `SharedComputerSection`) y `frontend/src/app/account/shared-computer.ts`, el puerto que borra los datos locales de la cuenta: el espacio de D1c y la copia del contenido de A3 |
| Almacenes del progreso y motores, con suscripción (F2, unidad 1) | Un almacén por clave y un motor por tipo, cada uno un singleton: `routeStore` en `frontend/src/entities/guide/`, `labStore` en `frontend/src/entities/exercise/`, y `campaignEngine` y `systemsEngine` en sus slices. Cada uno expone `changes`, un store de `zustand/vanilla` que lleva sólo la revisión y sube una vez por operación, después de escribir; `routeStore.toggleMark(collection, id)` alterna una marca y guarda una vez: lo usa Proyecto (F4), y F3 y F9 lo reusan para pasos y favoritos; el progreso sigue en su almacén. En React se lee con un selector chico (`useStore(routeStore.changes, (state) => state.revision)`), nunca con el store entero. Entre las fuentes legacy y `app/`, cada singleton tiene un solo dueño (`app.js`, `lab-api.ts` y los dos `register-*-engine.ts`); lo hace cumplir `qa/seams-guard-check.ts` |
| Biblioteca migrada a React/TypeScript (F3) | `frontend/src/pages/library/` (`ui`, con `library.css`, y `model`, con el filtro, las etiquetas, el destino del foco y los filtros en la URL), adaptador `frontend/src/app/legacy/register-library.tsx` (`window.TallerLibrary`) y la raíz de nuqs `url-state.tsx` |
| Navegación y progreso general | `frontend/app.js`, el shell: ya no dibuja ninguna vista (F8 portó la última) y `frontend/styles.css`, que es dueña de las reglas del shell que antes repartían `lab.css` y la hoja de la campaña: el menú y la barra lateral en cada ancho, `.lab-nav-count`, `.lab-empty`, `.sr-only` y el `touch-action` de los controles (F2, unidad 8). El banner de campaña y el contexto de la misión en el laboratorio (`.quest-banner` y `.quest-lab-context`) y el bloqueo de una misión (`.quest-direct-lock`) viven en `lab.css`. La página de Proyecto, su CSS y sus hitos ya no están ahí (F4), ni las reglas del Recorrido (F9) ni las de Método (F8). |
| Recorrido migrado a React/TypeScript (F9) | `frontend/src/pages/route/` (`ui`, con `route.css`, y `model`), con el temporizador como módulo de sesión (`model/focus-timer.ts`), y el adaptador `frontend/src/app/legacy/register-route.tsx` (`window.TallerRoute`), que lee `getContent().guide` al montar |
| Contenido del recorrido y biblioteca | `content/guide/`; tipos, progreso, los selectores de pasos (`model/route-selectors.ts`) y el catálogo de hitos del proyecto (del que sale `MILESTONE_IDS`) en `frontend/src/entities/guide/` |
| Catálogos de contenido (publicados en `window.*`) | `content/` → `tools/content/` → `build/curriculum.json` → la API (C2, fila siguiente) → la fuente de la API, con la última copia en IndexedDB (`frontend/src/shared/api/content/`, A3) → la compuerta de arranque (`frontend/src/app/boot/` y `frontend/src/app/content/`) → adaptador `frontend/src/app/legacy/register-catalogs.ts`, que lee `getContent()` |
| Contenido en MySQL (ADR 0006, C2) | `tools/content/` también escribe `build/curriculum.meta.json` (huellas y claves de etapa) → etapa `curriculum` de `backend/api/Dockerfile` → `content:import` y `backend/api/app/Content/`, con un registro tipado por fila en `app/Content/Record/` (C6) → 18 recursos de sólo lectura (`GET /api/exercises`, `worlds`, `workshops`, `atlas`, `guide` y, desde B2, `harness`, la plantilla de `content/harness/`); los bytes de cada porción los fija el generador, nunca `JsonResource`; desde D1a, cada etapa de taller publica su `id` |
| Ejercicios del recorrido y tipo `Exercise` | sección `lab` de `content/{rust,go}/manifest.yaml` y `content/{rust,go}/exercises/<id>/`; `frontend/src/entities/exercise/model/types.ts` |
| Laboratorio migrado a React/TypeScript (F7) | `frontend/src/pages/lab/`: `ui` (el mapa, las tres fases del ejercicio, los exploradores y sus hojas `lab.css`, `lab-page.css` y `quest-explorers.css`), `model` (la sesión del ejercicio elegido, los selectores del mapa y los puentes con la campaña y Sistemas) y `lib` (lo que toca el navegador). El adaptador son dos archivos de `frontend/src/app/legacy/`: `lab-api.ts` compone el catálogo, el almacén y el ejecutor sin dibujar, y toma lo que necesita de la página de la entrada sin React `composition.ts`; `register-lab.tsx` monta la página y publica `window.TallerLab`. Lo reutilizable vive más abajo: el catálogo, `labStore`, el diagnóstico y los modelos puros de los exploradores, con su mapa explícito de qué ejercicio tiene cuál (`explorer-kinds.ts`, `lab-explorer.ts` y `quest-explorer.ts`), en `frontend/src/entities/exercise/`; el armado del programa y la ejecución, en `frontend/src/features/run-exercise/` |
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
| Atlas migrado a React/TypeScript | `frontend/src/pages/atlas/` (`ui`, `model`, `lib`), conceptos en `content/atlas/` y adaptador `frontend/src/app/legacy/register-atlas.tsx`, que lee `getContent().atlas` al montar |
| Proyecto migrado a React/TypeScript (F4) | `frontend/src/pages/project/` (`ui`, con `project.css`, y `model`) y adaptador `frontend/src/app/legacy/register-project-page.tsx` (`window.TallerProjectPage`, con `mount` y `unmount` hasta F10); el catálogo de hitos en `frontend/src/entities/guide/model/project-milestones.ts` |
| Desafíos nuevos de campaña | sección `quests` de `content/{rust,go}/manifest.yaml` (la posición en el mundo fija tipo, `kind` y minutos del jefe) |
| Mundos de campaña | `content/campaign/` |
| Reglas, validación y progreso de campaña | `frontend/src/entities/campaign/`, adaptador `frontend/src/app/legacy/register-campaign-engine.ts` |
| Campaña migrada a React/TypeScript (F6) | `frontend/src/pages/campaign/` (`ui`, con `campaign-page.css`, y `model`, con la sesión del mundo elegido y el filtro), los selectores, conteos y constantes en `frontend/src/entities/campaign/`, y el adaptador `frontend/src/app/legacy/register-campaign.tsx` (`window.TallerCampaign`, con los tres métodos que usa `app.js`) |
| Contrato de simulaciones de Sistemas | `frontend/src/entities/systems-simulation/` (`defineModel`, tipos de vista y escena, y `mergeModelGroups`, el registro que une los modelos de los cuatro dominios para la página de Sistemas; F2, unidad 4. `sanitizeScene` sanea la escena de un modelo antes de dibujarla; F5) |
| Modelos de Sistemas | `frontend/src/entities/systems-simulation/models/{lowlevel,infra,play,pc}/` (un archivo por modelo, con `defineModel`) |
| Fichas de los talleres | `content/workshops/` |
| Núcleos Rust/Go de Sistemas | sección `systems` de `content/{rust,go}/manifest.yaml` y una carpeta por núcleo en `content/{rust,go}/exercises/` |
| Catálogos de Sistemas publicados en `window.SYSTEMS_*` | adaptadores `frontend/src/app/legacy/register-systems-{lowlevel,infra,play,pc}.ts`, que leen `getContent()` |
| Sellos y progreso de Sistemas | `frontend/src/entities/systems-workshop/`, adaptador `frontend/src/app/legacy/register-systems-engine.ts` |
| Sistemas migrado a React/TypeScript (F5) | `frontend/src/pages/systems/` (`ui`, con `systems.css`, y `model`, con la selección del taller y la parte en la URL) y adaptador `frontend/src/app/legacy/register-systems.tsx` (`window.TallerSystems`, con sus tres métodos (`init`, `mount` y `unmount`) hasta F10) |
| Estado navegable en la URL (F5) | `frontend/src/app/legacy/url-state.tsx`: `UrlStateProvider`, el `NuqsAdapter` con `history: 'replace'`, y `startUrlStateSync`, que activa la sincronización con el historial al montar la vista, no al evaluar el módulo |
| Animaciones | `frontend/src/shared/lib/celebration.ts` |
| Kits ZIP de proyecto | `frontend/src/features/download-project-kit/` (archivos puros y ZIP con fflate), `frontend/src/shared/lib/download-file.ts`, adaptador `frontend/src/app/legacy/register-project-kit.ts` |
| Respaldo global del progreso: exportar, importar, «Borrar todo» y las ranuras de respaldo (F2, unidad 6) | `frontend/src/features/progress-backup/`: `createProgressBackup` recibe las cuatro áreas (el recorrido y los adaptadores del laboratorio, de campaña y de Sistemas) y devuelve promesas al importar y al borrar (Q4 de F2). `frontend/src/app/progress-backup/` arma la única instancia (`appProgressBackup()`), que usan «Exportar mi progreso» del shell y Método: `progress-areas.ts` adapta las áreas y `server-reset.ts` es el paso del servidor de «Borrar todo» (contraseña, época y `POST /api/progress/reset`). Sólo el 200 de ese pedido habilita el borrado local (F8). `with-progress-sync.ts` lo une al motor de D1c: importar va al servidor, y un «Borrar todo» confirmado limpia el espacio de la cuenta y nunca las claves v1 |
| Método migrado a React/TypeScript (F8) | `frontend/src/pages/method/`: la bitácora, el pedido para el tutor, las fuentes, los respaldos y exportar, importar y «Borrar todo» con la contraseña (`ui/ResetDialog.tsx`). Lo monta `frontend/src/app/legacy/register-method-page.tsx` (`window.TallerMethodPage`), con `method.css` |
| Construcción y dependencias | `frontend/vite.config.ts` (su plugin copia los avisos de licencia a `dist/`), `frontend/tsconfig.app.json`, `package.json`, `package-lock.json`; generador del currículo en `tools/content/` (`npm run curriculum`, validación, `build/curriculum.json` y oráculos de equivalencia) |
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
  persistencia, transporte e interfaz; evitá sumar esas responsabilidades a `frontend/app.js`.
- Para ampliar una familia existente, seguí sus prefijos y contratos. Reservá
  `docs/` para documentación de desarrollo y `qa/` para verificaciones y fuentes
  de investigación; los resultados generados siguen excluidos de Git.
- Si una nueva responsabilidad necesita varios archivos, agrupala en una carpeta
  con nombre descriptivo. Agregá un `AGENTS.md` local sólo si tiene reglas propias.
- La estructura plana es el estado legacy. Una reorganización a carpetas debe
  resolver un problema concreto y actualizar en el mismo cambio imports de
  `frontend/src/app/main.tsx`, scripts npm, QA, Docker y documentación.
- La secuencia de etapas está en `frontend/src/app/main.tsx` (`runBoot`), y el orden de la cadena
  legacy, en `frontend/src/app/boot/legacy-views.ts`, que evalúa cada módulo después de publicado el
  contenido. Esos módulos comparten contratos mediante `window.Taller*`; respetá sus dependencias hasta
  reemplazarlas por imports explícitos dentro de cada funcionalidad.
  `qa/load-order-check.ts` declara esas dependencias.
- Evaluar una fuente legacy no arranca nada (F2, unidad 3): `app.js` exporta `startApp(progressBackup)`, que
  `legacy-views.ts` importa con nombre y llama una sola vez, después del último `import()`. `startApp()` llama
  `TallerLab.init()` antes de abrir el recorrido, y una segunda llamada lanza. `load-order-check` exige
  esa llamada después del último `import()` de la cadena.
- Las fuentes legacy de `frontend/` son módulos ES: importan helpers de `frontend/src/shared/`
  (escape HTML, normalización de búsqueda, clon JSON, niveles) en lugar de copiarlos.
  Antes de escribir un helper, buscá si ya existe ahí.
- Al agregar un asset, importalo desde la entrada o la funcionalidad que lo usa para
  que Vite lo procese. No agregues otro empaquetador ni un script de concatenación.
- Editá las fuentes, conservá los avisos de licencia y regenerá los artefactos.
  `dist/` es una salida ignorada, no una fuente para editar o versionar.
- Mantené las versiones y el lockfile sincronizados. Para una migración de interfaz,
  definí el framework y el build objetivo, organizá componentes por funcionalidad
  y avanzá por vistas verificables. Conservá contenido, modelos, runner y progreso
  mediante contratos explícitos; adaptá los checks al build nuevo.
- La salida es `dist/index.html`, un módulo y una hoja con huella en `dist/assets/`, y los dos avisos de licencia; el contenido llega de la API (A3). El HTML no lleva `<script>` ni `<style>` en línea: la política no los admite (`qa/csp-guard-check.ts`).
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
  ejercicios lo fija `tools/content/catalogs.ts`, porque el código legacy lo observa. Si un
  cambio no debe alterar los catálogos, `npm run curriculum && node tools/content/dump-globals.ts .`
  da los mismos bytes antes y después.
- El currículo actual tiene 100 ejercicios base, 12 desafíos nuevos de campaña y
  25 núcleos de Sistemas por lenguaje: 274 ejercicios en total. Hay 4 mundos y
  16 conceptos del Atlas por lenguaje, y 25 talleres de Sistemas compartidos.
  Una ampliación debe actualizar las expectativas del build, QA, interfaz y README.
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
- Para la migración, agrupá por funcionalidad: recorrido, laboratorio, atlas,
  campaña y Sistemas. Los componentes compartidos deben tener uso real en varias
  vistas; evitá carpetas genéricas de utilidades que acumulen responsabilidades.
- Definí entradas y salidas explícitas de cada componente o módulo. Reemplazá
  gradualmente los globals por imports y adaptadores, conservando los contratos
  durante la transición. No mezcles cambios del currículo con una reescritura de UI.
- El código nuevo usa TypeScript y ES modules (`export`/`import`); `allowJs` permite
  migrar el JavaScript legacy de forma incremental. Los globals `window.Taller*`
  son adaptadores transitorios en el seam con la aplicación legacy, no el contrato
  interno de las funcionalidades React.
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

Estas reglas se aplican a los cambios nuevos y a los módulos que se migren; el
formato ya es uniforme porque Prettier cubre todo el código propio. Las fuentes y
skills de referencia están en `docs/agent-skills.md`.

## Feature-Sliced Design incremental

Usá Feature-Sliced Design como regla de dependencias y propiedad, no como una
plantilla de carpetas. Durante la migración empezá por las capas que el flujo real
necesite: `app` para entrada y providers, `pages` para vistas completas y `shared`
para infraestructura o UI sin reglas de negocio. Abrí slices en `features` para
acciones de valor para el alumno y en `entities` para conceptos de dominio estables
sólo cuando varios consumidores justifiquen ese seam. No agregues `processes` —está
deprecada— ni `widgets` hasta que exista un bloque autónomo que realmente los necesite.
Estado actual: `frontend/src/app` (entrada, arranque, raíz de la cuenta y adaptadores legacy), `frontend/src/pages/atlas`, `frontend/src/pages/campaign`, `frontend/src/pages/library`, `frontend/src/pages/project`,
`frontend/src/pages/lab`, `frontend/src/pages/method`, `frontend/src/pages/route` y `frontend/src/pages/systems` (las páginas migradas), `frontend/src/pages/account`, `frontend/src/pages/admin`, `frontend/src/features` (`confirm-password`, `download-project-kit`, `progress-backup`, `progress-sync`, `run-exercise` y `sign-in`), las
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
- Adoptá la estructura por slices al migrar una funcionalidad o cuando resuelva un
  problema concreto de cohesión o dependencias. No muevas todo el legacy de una vez
  ni crees capas, abstracciones o reexports para usos hipotéticos.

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
