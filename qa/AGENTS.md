# Verificación e investigación

Estas reglas complementan el `AGENTS.md` raíz. Ejecutá los comandos desde la raíz
del repositorio. Los checks son TypeScript (`qa/*-check.ts`) que Node 24 ejecuta
directamente; usan `node:assert`, contextos VM y `qa/lib/`, sin framework de pruebas. Las pruebas
nuevas del front (Vitest y Playwright, ADR 0008) viven aparte: ver «Pruebas del front».

- `qa/lib/sources.ts` empaqueta en memoria con esbuild cualquier fuente del navegador
  (JS o TS, con imports) y la ejecuta en un contexto VM con globals falsos
  (`runSource`), o la importa como módulo (`importModule`). Cargá siempre las fuentes
  por ahí: así los checks no dependen del formato ni de la ubicación del archivo.
  `runModuleEntry` evalúa una entrada como módulo en el contexto VM y devuelve sus exportaciones, y
  `bundleApp(path, { withoutStartCall: true })` empaqueta el arranque sin su `startApp(…);` (un plugin de
  esbuild la saca donde esté) para probar que evaluar no arranca, y `expose` deja en
  `globalThis.__QA_EXPOSED__` lo que exportan otros módulos del mismo paquete, como `appProgressBackup`. Con `withContent`, la fuente
  arranca con el contenido ya publicado por `qa/lib/publish-content-fixture.ts`, como lo deja la
  compuerta. `qa/lib/legacy-sources.ts` da `loadAppShell` (las exportaciones de `app.js`,
  sin arrancar) y `loadLab` (evalúa `lab-api.ts`, la parte del laboratorio que no dibuja, lo publica como
  `TallerLab` y llama `init()`).
- Los checks importan archivos de `qa/` con extensión `.ts` explícita y sólo usan
  sintaxis TypeScript borrable; `tsconfig.qa.json` los tipa en `npm run typecheck`.
- `qa/run-checks.ts` es la lista única de la suite que ejecuta `npm test`. Separa los checks web de
  los de operación (`audit-summary-check`, `compose-runs-check`, `compose-mail-check`,
  `curriculum-audit-check`, `init-env-check`, `apply-grants-check` y `go-warm-cache-check`), que leen
  `backend/` o `docker/`, revisan archivos de operación o necesitan la CLI de `openssl` o de `git`. `npm test` corre los dos grupos; la imagen web (`frontend/Dockerfile`) construye sin
  `backend/` en su contexto, así que corre sólo los web, con `QA_CHECKS=web`. Un check nuevo que lea
  algo fuera del contexto de esa imagen, o use una CLI que `node:24-alpine` no trae, va al grupo de operación.
- `qa/lib/legacy-sources.ts` concentra las rutas y el orden de carga de las fuentes
  del navegador; al mover o portar un archivo, cambiá su ruta ahí y no en cada check.
- Los catálogos se publican desde el contenido que carga la compuerta de arranque: `build/curriculum.json`,
  que `tools/content/` genera a partir de `content/`. Los checks y la red E2E lo sirven con una API simulada
  (`qa/lib/content-server.ts` y el doble de `qa/e2e/fixtures/api-double.ts`). `npm test` lo regenera por `pretypecheck`; antes de un check suelto, después
  de editar `content/`, corré `npm run curriculum`.
- `tools/content/dump-globals.ts` es el oráculo de equivalencia. Vuelca en JSON canónico lo que
  publican los adaptadores, los modelos de Sistemas y el Atlas. `qa/dist-content-check.ts`
  evalúa el `dist/` construido con la API simulada (la sesión y los 17 recursos) y exige que sus globals
  sean los del oráculo y que cada porción tenga la huella del generador. Un refactor puro deja el oráculo idéntico.

## TDD para cambios de comportamiento

Leé `.agents/skills/tdd/SKILL.md` y sus referencias al trabajar test-first.
Elegí la interfaz pública afectada y el comportamiento observable antes de
escribir la prueba; la skill requiere acordar ese alcance con el usuario.
Para los contratos existentes, usá los checks del mapa siguiente como referencia.

1. Escribí una prueba pequeña para un comportamiento o regresión concreta.
2. Ejecutala y verificá que falle por el comportamiento pendiente, no por un
   error de sintaxis, fixture o entorno.
3. Implementá lo mínimo para que pase y ejecutá el check afectado.
4. Repetí por comportamiento; hacé la revisión y la refactorización con los checks
   en verde, preservando las pruebas de los contratos.

Mantené pruebas rápidas, independientes y deterministas. Los valores esperados
deben surgir de la consigna o de ejemplos resueltos de forma independiente.
Simulá la red y el almacenamiento en sus interfaces; conservá los modelos puros
como implementaciones reales. Los flujos de navegador complementan las pruebas
de módulos. Para documentación e instalación de skills, verificá archivos y
comandos: no hace falta inventar tests de producto.

## Elegir comprobaciones

Para React Doctor y Desloppify, consultá `tools/quality/AGENTS.md`. Son controles
complementarios; una puntuación no reemplaza las pruebas de comportamiento.

`npm run build` regenera la aplicación mediante Vite y deja `dist/index.html`, un módulo y una hoja en
`dist/assets/`, sin el currículo y sin código en línea. `npm test` ejecuta todos los checks locales de
`qa/run-checks.ts`; al agregar un check, sumalo a esa lista. `npm run lint` y
`npm run format:check` se ejecutan antes de cerrar cambios de código; el segundo es
no mutante. Formateá los archivos propios que
cambies y evitá reformatear las skills importadas o las salidas generadas.

| Cambio | Comprobaciones locales |
| --- | --- |
| Empaquetado, assets u orden de arranque | `npm run build`; `node qa/build-check.ts`, `node qa/dist-content-check.ts`, `node qa/load-order-check.ts` (lee la secuencia de etapas de `main.tsx` y la cadena de `legacy-views.ts`) y `node qa/vite-proxy-check.ts` (`npm run dev` pasa `/api/` al stack y `vite preview` no) |
| Arranque, compuerta del contenido, adaptadores `window.Taller*` o navegación por vistas | `node qa/boot-check.ts`; los E2E de `qa/e2e/specs/content-gate.spec.ts`, `content-api.spec.ts` y `session-stage.spec.ts`; con `npm run test:unit`, las specs de las etapas en `frontend/src/app/boot/` y las de la fuente y la copia en `frontend/src/shared/api/content/`. Contra el stack levantado, `node qa/classroom-boot-check.ts` mide 40 arranques desde una IP (no forma parte de `npm test`) |
| Acceso, sesión y «Tu cuenta» | Con `npm run test:unit`, las specs de `features/sign-in`, `features/confirm-password`, `pages/account`, `entities/session`, `entities/privacy-notice`, `shared/api/http` y `shared/ui/form`; los E2E `session-stage`, `sign-in`, `account`, `invitation`, `privacy-notice`, `reset-password`, `access-hygiene`, `account-password`, `account-data` y `account-hygiene` (`.spec.ts`) |
| Administración | Con `npm run test:unit`, las specs de `pages/admin`, `pages/account/ui/admin-entry.spec.tsx` y `app/account/admin-dialog.spec.tsx`; los E2E `admin-entry`, `admin-accounts`, `admin-invitations`, `admin-layout` y `admin-results-layout` (`.spec.ts`) |
| IDs de ejercicios, mundos, talleres o conceptos | `node qa/curriculum-ids-check.ts` |
| Contenido en `content/` | `npm run curriculum` y, entre los checks que leen el currículo real, `content-check`, `campaign-content-check`, `guide-content-check`, `atlas-check`, `curriculum-meta-check`, `curriculum-ids-check`, `systems-check` y el `systems-<dominio>-check` que corresponda (`node qa/<nombre>.ts`); `npm test` los corre todos; si ningún catálogo debe cambiar, `npm run curriculum && node tools/content/dump-globals.ts .` da los mismos bytes antes y después |
| Generador en `tools/content/` | El `node qa/content-*-check.ts` del módulo tocado (usan fixtures temporales y no leen `content/`), `node qa/curriculum-meta-check.ts` si toca el meta (`build/curriculum.meta.json`) y el oráculo de la fila anterior |
| Ejercicios o contratos de revisión | `node qa/content-check.ts` y `npm run test:unit -- features/run-exercise entities/exercise` |
| Recorrido, biblioteca o respaldo global | `node qa/guide-content-check.ts`, `node qa/app-shell-check.ts` y, con `npm run test:unit`, las specs de `features/progress-backup`, `app/progress-backup` y `pages/route`; los E2E `route-steps.spec.ts`, `route-lesson.spec.ts`, `route-timer.spec.ts`, `route-progress.spec.ts` y `route-kept-state.spec.ts`; para la Biblioteca, `qa/e2e/specs/library.spec.ts` y las specs de `pages/library` |
| Lectura, respaldo o avisos de carga del progreso | `node qa/versioned-storage-check.ts` (incluida la regla de dos pestañas: el elemento que una quitó vuelve al guardar la otra, ADR 0003, decisión 9) y el check del almacén afectado |
| Método, importar, exportar o «Borrar todo» (F8) | con `npm run test:unit`, las specs de `pages/method`, `app/progress-backup` y `features/progress-backup`; `node qa/boot-check.ts` (los tres pedidos van antes del borrado local) y los E2E `method-*.spec.ts` |
| Sincronización del progreso, espacio de la cuenta o «Salir» (D1c y F11d) | Con `npm run test:unit`, las specs de `features/progress-sync`, `app/progress-sync`, `app/progress-backup`, `app/account`, `features/sign-in` y `pages/account`; `node qa/boot-check.ts`, `node qa/merge-fixture-check.ts` y `node qa/import-cases-check.ts`; los E2E `progress-sync`, `progress-question`, `shared-computer` y `account` (`.spec.ts`). Contra el stack, `npm run api:sync:check` y `npm run api:import:check` |
| Almacenes, motores o quién importa sus singletons | `node qa/seams-guard-check.ts`: cada clave del progreso en un solo archivo, `openVersionedStore` sólo en los cuatro dueños, ninguna fábrica importada y, entre las fuentes legacy y `app/`, ningún valor de los cuatro índices fuera de su dueño (R4; el armado de `app/progress-backup/` y el de `app/progress-sync/` también pueden) y ningún import profundo de un slice, sino su índice o una entrada sin estado (R6). Por debajo de `app/`, nada importa el JSON del currículo ni `getContent()` (R5). Las specs de cada almacén y motor (`npm run test:unit`) prueban la suscripción |
| Enlaces entre vistas: la gramática de URL y los puentes como datos | Con `npm run test:unit`, las specs de la gramática (`shared/config/url-grammar.spec.ts`) y de los puentes (`entities/campaign/model/mission-bridge.spec.ts` y `entities/systems-workshop/model/workshop-bridge.spec.ts`, con sus entradas `bridge.spec.ts`). |
| Evidencia de aprobación | `node qa/exercise-evidence-check.ts` y, para el veredicto de una ejecución del servidor, `run-verdict.spec.ts` y `run-decisions.spec.ts` (`npm run test:unit -- features/run-exercise`) |
| Atlas | `node qa/atlas-check.ts` |
| Mundos, desbloqueos, XP o progreso de campaña | `node qa/campaign-check.ts`, `node qa/campaign-content-check.ts`; con `npm run test:unit`, `entities/campaign/model/selectors.spec.ts` y las specs de `pages/campaign` |
| Página del laboratorio: mapa, fases, editor, ejecución o reflexión | `npm run test:unit -- pages/lab features/run-exercise entities/exercise shared/ui/code-editor` y los E2E `lab-*.spec.ts` y `cycle.spec.ts` |
| Importación, validación o exportación del laboratorio | `node qa/lab-state-check.ts`, campaña y Sistemas |
| Contexto de campaña o Sistemas dentro del laboratorio | Con `npm run test:unit`, `pages/lab/model/mission-bridges.spec.ts` y `pages/lab/ui/exercise/MissionContext.spec.tsx`; los E2E `bridges.spec.ts` |
| Exploradores del laboratorio, de robot y de paquetes | Con `npm run test:unit`, las specs de `pages/lab/ui/explorers`, las del mapa y las de los modelos (`entities/exercise/model/explorer-kinds.spec.ts`, `lab-explorer.spec.ts` y `quest-explorer.spec.ts`, con la entrada `explorers.spec.ts`); los E2E `lab-explorers.spec.ts` y `lab-explorer-focus.spec.ts` |
| Catálogo, sellos, progreso o página de Sistemas | `node qa/systems-check.ts` (carga el catálogo puro de `entities/exercise`, no evalúa el laboratorio); con `npm run test:unit`, las specs de `pages/systems` y de `entities/systems-simulation/lib/sanitize-scene.spec.ts`; los E2E `systems.spec.ts`, `systems-react.spec.ts` y `systems-url.spec.ts` |
| Modelo lowlevel, infra, play o pc | El correspondiente `node qa/systems-<dominio>-check.ts` |
| Generación de proyectos o ZIP | `node qa/project-kit-check.ts` (usa la fábrica pura del catálogo) |
| Ejecutor Go (`backend/executor/`) | `npm run lint:executor` y `npm run test:executor`; con Docker real, `npm run test:executor:integration` (no forman parte de `npm test`) |
| API Laravel (`backend/api/`) | `npm run api:test`, `npm run api:format:check` y `npm run api:analyse`; con el stack levantado, `npm run api:smoke`, `npm run api:content:check` (las 18 porciones a través de Nginx) `npm run api:runs:check` (ejecuciones reales en el sandbox, cuotas, cola y log) `npm run api:sync:check` (la sincronización del progreso de punta a punta y la medición de SC-010) y `npm run api:import:check` (la importación del progreso v1, «Borrar todo», el tope de 24 MiB y la medición de la importación más grande); no forman parte de `npm test` |
| Fusión del progreso o hitos del recorrido (D1a) | `node qa/merge-fixture-check.ts` (el fixture compartido `qa/fixtures/shared/merge-cases.json` contra el módulo de TypeScript; no se regenera) y `node qa/route-milestones-check.ts` (el fixture `qa/fixtures/shared/route-milestones.json` contra el catálogo de hitos de `entities/guide` y `MILESTONE_IDS`, importados); los dos corren en `npm test` |
| Importación del progreso v1 (D1b) | `node qa/import-cases-check.ts` (el fixture compartido `qa/fixtures/shared/import-cases.json`: el crudo de cada copia, el normalizado que sale de los parsers del front, sin pérdida por sección, y los conteos; no se regenera); corre en `npm test` |
| Plantilla del harness (`content/harness/`) | `node qa/content-harness-check.ts` (sus casos en `qa/fixtures/shared/harness-cases.json`, que también corre Pest) |
| Caché precalentado de Go (`backend/executor/images/go/warm/main.go`) o los `imports` de un ejercicio de Go | `node qa/go-warm-cache-check.ts` (lee `backend/`: corre en `npm test`, no en la imagen web) |
| Superficie auditada o resumen de la auditoría (B3) | `node qa/audit-summary-check.ts` (los escenarios del contrato `audit-summary.md`; corre en `npm test`) y, con una corrida real, `npm run audit:gate -- --body-file=qa/curriculum-audit/summary.md` |
| Entrada `npm run api:audit` (`qa/curriculum-audit.ts`) | `node qa/curriculum-audit-check.ts` (con un `docker` y un `git` falsos en el `PATH`, en una copia temporal; corre en `npm test`, no en la imagen web) |
| Compose, Nginx o `init-env.sh` de las ejecuciones | `node qa/compose-runs-check.ts`, `node qa/nginx-api-blocks-check.ts` (las ubicaciones de `/api/runs` y `/api/sync` repiten las directivas de `/api/`) y `node qa/init-env-check.ts`; los tres corren en `npm test` |
| Cabeceras, nonce, caché, cierre por CSRF o límites de Nginx (C4) | `node qa/nginx-headers-check.ts` y, para las plantillas públicas, `node qa/nginx-public-check.ts`; corren en `npm test` |
| HTML, estilos o scripts que la política del navegador puede bloquear (C4) | `node qa/csp-guard-check.ts` (corre en `npm test`) y el recorrido en Chromium contra un stack: `STACK_BASE_URL=<url> npx playwright test --config qa/e2e/stack.config.ts` |
| Permisos de MySQL o una tabla nueva (C4) | `qa/fixtures/mysql-roles.json` y `docker/mysql/db-grants.sql` en el mismo cambio; `node qa/apply-grants-check.ts` y, con el stack levantado, `npm run api:grants:check` |
| `docker/public.sh` o `docker/compose.public.yaml` (C4) | `node qa/public-script-check.ts` (con `docker`, `openssl` y `curl` falsos; corre en `npm test`), `sh backend/api/scripts/compose-check.sh` (necesita `jq`) y `npm run public:check` |
| Certificado automático (C4) | `npm run public:acme-check` (contra Pebble; unos 11 minutos) |
| Respaldo o restauración (C4) | `npm run public:backup-check` (contra un S3 local; unos 5 minutos) |
| Correo en Compose y usuarios de MySQL (C3c) | `node qa/compose-mail-check.ts` (redes, credenciales, endurecimiento y cadena de plazos de `worker-mail`, y Mailpit) y `node qa/apply-grants-check.ts` (`apply-grants.sh` con un `mysql` falso); corren en `npm test`. Con el stack levantado, `sh backend/api/scripts/check-mail.sh` |
| Lógica, almacenes y componentes del front nuevo o movido | `npm run test:unit` (Vitest; también corre dentro de `npm test`) |
| Enlaces, recargas, arranque con progreso, puentes entre vistas y aspecto del front | `npm run build && npm run test:e2e` (Playwright contra `dist/index.html`; no forma parte de `npm test`); el laboratorio, en las specs `lab-*.spec.ts` |
| Sólo documentación | Verificar rutas, comandos y enlaces locales; `git diff --check` |

Para una reorganización de archivos o un cambio transversal, regenerá la página
y ejecutá la suite local completa que también usa `frontend/Dockerfile`:

```sh
npm run build
npm test
```

## Pruebas del front (ADR 0008)

Se corren así: `npm run build && npm run test:e2e` para toda la red, y una sola spec con
`npm run test:e2e -- specs/<archivo>`. Con `E2E_PORT=<puerto>` dos worktrees corren la red a la vez
sin chocar en el puerto, y `npm run test:e2e:install` baja el navegador una vez por máquina. Los
checks de dominio de arriba siguen como están; no se migran en bloque.

- **Vitest** corre las specs junto al módulo (`frontend/src/**/*.spec.ts`), en `node`. Los `*.spec.tsx` corren
  en el proyecto `dom` (`jsdom` y Testing Library, con el setup `frontend/src/vitest.setup.ts`). Sin `globals`: cada spec
  importa `describe`, `it` y `expect` de `vitest`. ESLint no deja llamar `useStore` sin selector. Una spec `.ts` que necesita DOM usa la directiva
  `// @vitest-environment jsdom`. jsdom no implementa `<dialog>`: las specs que abren uno lo simulan con un stub
  mínimo, y el foco y Esc reales los prueban los E2E.
- **Playwright** corre en `qa/e2e/` contra el `dist/index.html` que sirve `vite preview`, sin Nginx y
  sin API, en el Chrome Headless Shell. `npm run test:e2e` no construye: antes, `npm run build`.
- **Page Objects por fixtures,** con localizadores por nombre accesible (rol, etiqueta y texto). Una
  clase o un id sólo entra dentro de un Page Object, para un elemento sin nombre accesible. Las
  aserciones van en la spec, no en el Page Object. La excepción es `css-contract.spec.ts`, donde el
  selector de CSS es justamente lo que se prueba.
- **La API la simula un doble** (`qa/e2e/fixtures/api-double.ts`), un fixture automático que por omisión
  responde con la sesión de un estudiante y las 17 porciones del contenido. `test.use({ sessionAccount })` cambia la cuenta (`null`: sin
  sesión), y `api.on` y `api.reply` fijan las respuestas de una ruta. Un pedido a `/api` sin respuesta en
  el doble hace fallar el test. `boot-check` y `dist-content-check` responden la sesión y las
  porciones desde `qa/lib/content-server.ts`, que separa `sessionRequests` de `requests`.
- **Ninguna prueba toca un servicio público.** `/api/runs` se simula sobre el doble de la API
  (`qa/e2e/fixtures/compiler-double.ts`), y un pedido fuera del servidor de pruebas hace fallar el test. Una excepción de la
  página o un `console.error` también lo hacen fallar, salvo lo que figure en la lista blanca de
  `qa/e2e/lib/console-allowlist.ts` o en un `expectIssue` de la prueba, siempre con su motivo.
- **La cuenta en las pruebas.** `FakeReply.body` con `cutBody` simula un cuerpo que se corta, y
  `holdFirstReply` (`pages/account/ui/render-account.tsx`) retiene un pedido. En los E2E, una descarga
  se espera con `page.waitForEvent('download')`, y las rutas se registran con `answerConfirmation`,
  `answerExport` y `answerDeletion` (`qa/e2e/lib/account-contract.ts`).
- **La administración en los E2E.** Una ruta con id se registra con su propio `api.on`, y `ApiCall.search`
  lleva la query de cada pedido. `AdminPage.open()` es el único método que sabe cómo se abre. El
  portapapeles necesita `permissions: ['clipboard-read', 'clipboard-write']`.
- **Los valores esperados salen del contrato:** el README, el mapa del front y las fixtures
  congeladas de `qa/fixtures/`, nunca el código que se prueba. El reloj se controla con `page.clock`.
- **Una prueba que fija un defecto conocido lleva `KNOWN DEFECT` en el nombre** y cita su referencia
  (el mapa o un hallazgo de F1). Quien lo corrige cambia esa prueba en su commit TDD.

## Red de seguridad para refactors

- `qa/fixtures/curriculum-ids.json` es contrato: fija IDs, títulos, composición de
  mundos, núcleos y objetivos de cada taller y enlaces del Atlas. Cambiar un ID exige migrar el
  progreso guardado y actualizar el fixture a mano; nunca lo regeneres para que un
  check pase.
- `qa/fixtures/progress-master-2a278ad-storage.json`, `progress-master-2a278ad-export.json`
  y `progress-d0e1b49-export.json` son progreso real generado por esas versiones (las
  cuatro claves de `localStorage` y dos exportaciones). Fijan la compatibilidad del
  formato v1: arrancar con ellas no escribe, no respalda ni avisa, y sus secciones se
  importan sin pérdida. Están congeladas: nunca las regeneres ni las edites.
- Desde D1c, `StorageControl.seed` de los E2E y `bootApp` de `boot-check` siembran el progreso en el
  espacio de la cuenta, y `writes()` y `snapshot()` devuelven sus claves con el nombre v1. Lo que se diga
  de las claves v1 reales se prueba con `seedRaw`, `rawWrites` y `rawSnapshot`.
- `qa/fixtures/explorer-kinds-a179d03.json` es la clasificación de los 274 ejercicios que daban
  las dos expresiones regulares de los exploradores en `a179d03`. El mapa explícito tiene que
  coincidir con ella; está congelada.
- `app-shell-check` y las specs de `pages/lab` y `pages/route` caracterizan el comportamiento actual,
  incluidos defectos conocidos con `KNOWN DEFECT` en el nombre de la prueba. Al corregir uno,
  cambiá su escenario en el mismo commit TDD: primero la prueba nueva que falla,
  después la corrección.
- `qa/lib/app-adapters.ts` lista los métodos de cada `window.Taller*` que consume
  `frontend/app.js` (desde F2, `TallerLab` incluye `init`; desde F6, `TallerCampaignEngine` también, y `TallerCampaign` no): los fakes de `app-shell-check` salen de esa lista y `boot-check`, que
  empaqueta `frontend/src/app/main.tsx` sobre el DOM falso de `qa/lib/fake-dom.ts` y le sirve el
  contenido con `qa/lib/content-server.ts`, exige que los adaptadores reales los publiquen, que todas
  las vistas y «Borrar todo» funcionen, y que la compuerta espere el contenido, muestre la carga y
  avise si falla (FR-020). Su arnés corre los temporizadores por vencimiento.
- `load-order-check` lee la secuencia de etapas de `main.tsx` y la cadena de `legacy-views.ts`, y
  declara qué fuente legacy debe evaluarse antes que otra y por qué. Al mover o portar un archivo, actualizá su ruta en la tabla sin relajar la
  restricción.

Los checks locales prueban estructura y comportamiento JavaScript. No prueban
por sí solos que las soluciones Rust/Go compilen ni que la interfaz funcione
en un navegador. Los cambios de UI requieren revisar el flujo afectado, teclado,
editor, guardado, importación/exportación, respuesta del revisor y viewport móvil.
Usá respuestas simuladas para comprobar transporte sin llamadas públicas masivas.

## Compiladores y evidencia

- `npm run api:audit` es la auditoría masiva (B3): local, con runsc y su propia instancia del
  ejecutor, sin restricción de corridas. Sus informes (`qa/curriculum-audit/`) son estado
  generado; un informe cuyos sellos no coinciden con el contenido, la plantilla o las imágenes
  actuales no vale. En los PR que tocan `qa/lib/audit-surface.ts`, el resumen va en la descripción
  y lo comprueba `audit-summary`: si algo de esa superficie cambia después de la corrida, el
  resumen deja de valer y hay que auditar de nuevo.
- `node qa/project-kit-check.ts --docker` ejecuta Cargo/Go en contenedores
  descartables. Necesita las imágenes locales `rust:1.90-alpine` y
  `golang:1.25-alpine`; el script no las descarga.
- Usá `--write-report` en el check de kits sólo después de una ejecución real
  con compiladores. Una ejecución estructural no debe reemplazar esa evidencia.
- Los manifiestos `*-validation.json`, previews, logs y resultados de pruebas
  son estado generado e ignorado. No los agregues a Git ni presentes un registro
  viejo como comprobación del código actual.
- Para nuevas pruebas, comprobá contratos observables y regresiones concretas;
  evitá asserts que sólo repitan detalles internos de implementación.

## Investigación

Guardá las fuentes educativas en `research-*.md`, con fecha de consulta, enlaces
primarios y límites de la evidencia. La investigación de herramientas del agente
va en `docs/agent-skills.md`. Conservá atribuciones sin copiar cursos o ejercicios
externos como si fueran contenido original del taller.
