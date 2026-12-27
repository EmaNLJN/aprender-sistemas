# F10b · Puesta al día del plan (2026-12-25)

Corrige `plan-f10b.md` y `contracts/f10b-shell-router.md` contra la base real: `master` en `f3cca1c`, con F10a. Lo que acá no se nombra sigue valiendo.

## Antes de empezar

- **El diseño del plan sirve.** Un prototipo descartable con la raíz única, el shell y el router pasó la red entera sin editar ninguna prueba: 806 en verde y 1 en rojo, la de F10-A1, que tiene que cambiar. Son las 766 de la base más las 41 de F10a.
- **El DOM del shell** es el mismo en 48 estados (8 vistas; alumno y admin; vacío, con avance y bloqueado), salvo el `aria-pressed` de `<body>`.
- **El tamaño no es problema:** el arranque baja de 1 454 136 a 1 428 218 caracteres y el margen sube de 45 864 a 71 782. Los avisos de lint de `frontend/` bajan de 22 a 20.
- **Copiar el plan tal cual rompe diez cosas** (§1, filas 1 a 10). Se midieron rompiendo el prototipo: nueve las detecta alguna prueba y la 9, ninguna.
- **La partición:** dos carriles sin contratos entre sí, un corte del coordinador y, después, la administración en su propio PR (§3).

## 1. Las diferencias que importan

### Rompen algo que ve el alumno

| # | El plan dice | Hoy | Qué hacer | Si falta |
| --- | --- | --- | --- | --- |
| 1 | Cuatro etapas (líneas 2576 y 2963) | Cinco: `progressStage` vincula el espacio de la cuenta antes de abrir los almacenes (`frontend/src/app/main.tsx:30`) | `[tokenStage, sessionStage, contentGate, progressStage, shellStage]` | 17 E2E en rojo: el progreso no se lee ni se envía |
| 2 | No lo nombra | `AccountRoot.tsx:41-48` recarga si al montarse ve un token en el hash | La raíz se dibuja antes que las etapas, así que ese efecto recargaría en bucle. El oyente pasa a `tokenStage`, que lee, borra y recién entonces escucha | 24 E2E: no abre ninguna invitación ni restablecimiento |
| 3 | Si una página lanza, «el alumno no ve ninguna diferencia» (242) | Falso con una sola raíz: React desmonta todo y queda la pantalla vacía | Un límite de error por página, otro para la cuenta y otro afuera. El mensaje es el de hoy por página («No se pudo mostrar el recorrido.»): lo pide `boot-order.spec.ts:90` | 1 E2E |
| 4 | Un arranque fallido sólo va a la consola (2999) | `showBootFailure` borra la copia del contenido y ofrece «Recargar» (`main.tsx:31-34`, `boot/boot-failure.ts:17-28`) | Una pantalla más de la raíz. La usan el `catch` del arranque y el límite de afuera: sin ella, un contenido que el shell no puede leer deja todo en blanco y la copia dañada guardada | `content-api.spec.ts:130` y la E2E nueva de §4 |
| 5 | `watch-sync.ts` pasa a `startTaller` (69) | `currentProgressSync()` es `null` hasta `progressStage` (`legacy/watch-sync.ts:15-16`) | Va al final de la etapa del shell, como en `app.js:173` | 14 E2E: cierra sin preguntar con cambios sin enviar |
| 6 | El pie sigue sólo a `routeStore.changes` (1838) | `storageAvailable()` también depende del modo de D1c, que cambia sin revisión (`route-store.ts:52-54` y `:130`) | Suscribirse además a `sync.state.mode`. `onModeChange` desaparece | `sync-status.spec.ts:168` |
| 7 | `navigate()` redibuja siempre (817) | La Biblioteca sigue su query por nuqs: sólo la redibuja un cambio de vista (`app.js:158-159`) | La misma condición en el navegador | `library.spec.ts:456` |
| 8 | El selector hace `replaceState` siempre (2745) | Sólo si la URL cambia (`app.js:129-133`): si no, nuqs pierde el último filtro | La misma condición | `library.spec.ts:717` |
| 9 | `MethodPage` sin `redraw` | Lo pide (`MethodPage.tsx:17`): reescribe la URL, redibuja y devuelve el foco si quedó en `<body>` (`app.js:135-139`) | `redraw` va en `PageContext` | El foco no lo prueba nadie (§4) |
| 10 | `LabPage` con `programBuilder` (2127) | A4 lo sacó: pide `harness` y llama `labHarness.refresh()` al entrar (`LabPage.tsx:40`, `register-lab.tsx:38`) | Igual en su entrada | 3 E2E de `lab-sandbox` |

### Cambian la tarea

| # | Tarea | Hoy | Qué cambia |
| --- | --- | --- | --- |
| 11 | T028, la cuenta | `AccountRoot` da cinco contextos y dibuja siete piezas (`:53-83`), y lo montan cuatro sitios (`account-stages.ts:30`, `:40` y `:48`; `content-stage.ts:33`) | Los contextos suben a `AppProviders`, alrededor de todo, porque la administración usa `useOtherAccountExit` (`use-paged-list.ts:64`). Las cuatro llamadas se van. `provideOtherAccountExit` (`mount-account-root.tsx:17`) pasa a `startTaller`; sin él falla `sync-other-account.spec.ts:71` |
| 12 | T028, cuándo hay cuenta | La raíz de la cuenta aparece con la sesión, con un ingreso pedido o con la copia sin servidor | Está desde el primer cuadro y no dibuja nada hasta que hay cuenta (`selectReadyAccount`). Dibujarla antes de las etapas no lee el almacenamiento: comprobado |
| 13 | T022, el marcado | `index.html` suma `#account-status` (29), `#content-copy-notice` (37) y `#sync-notices` (38) | Van en el shell, vacíos de verdad: el CSS usa `:empty`. `copy-notice.ts` no se toca: React dibuja su `div` sin hijos |
| 14 | T021, las vistas del arranque | `SessionView` sólo tiene `showLoading` y `clear`. `progress-stage.ts:56-59` también escribe `#main`. La compuerta suma la falla `access` y otro texto de versión (`gate-view.ts:6-18`) | Un almacén con una pantalla por región; no hay falla ni espera de la sesión |
| 15 | T018, el avance | `trackSteps` y `countCompletedSteps` ya están en `entities/guide` | El resumen los usa. Vive en `shell-state.ts`, el único dueño de R4 para `guide` en el shell |
| 16 | T023 y T028, R4 | `app/progress-sync/` es dueño de los cuatro índices (`qa/lib/seams-guard.ts:21-41`) | La tabla final conserva `...PROGRESS_SYNC_ASSEMBLY` en las cuatro filas |
| 17 | T025, `qa/` | Los 15 globals de catálogos son iguales a `curriculumDocument()` más `entities/systems-simulation` (comprobado) | Diez checks leen eso directamente, antes de tocar producción. El paquete único sólo hace falta para el laboratorio |
| 18 | T025, tres casos | `import-cases.ts:5` usa el arnés del shell. `lab-state-check` siembra un catálogo inventado y motores falsos por `window` (`:77`, `:470`). `project-kit-check` inyecta un laboratorio falso (`:403`, `:564`) | La sustitución mecánica no les sirve: ver P1, P2 y P3 |
| 19 | T025, el laboratorio aparte | `lab-state-check.ts:671` exige que el paquete de `lab-api.ts` no lleve motores | Pasa a llevar una vez cada clave: laboratorio, campaña y Sistemas; ninguna del recorrido |
| 20 | T028, la CSP | Un HTML sin nada en línea, un módulo y una hoja en `dist/assets/`. `csp-guard-check.ts:216` exige al menos un `frontend/*.js` | Se saca esa condición. La política no pide nada más |
| 21 | T027, las hojas | Faltan `sync.css` y `notices.css` en `BASE_SHEETS` (`main.tsx:15-16`) | Se copia el orden de `main.tsx` |
| 22 | T026 y T029, los E2E nuevos | `CONTENT_URL` y `ADMIN_ACCOUNT` no existen | `page.route(isPortion('guide'), …)` con `route.fallback()`, y `ADMIN` de `lib/api-contract.ts` |
| 23 | T030, la administración | `AccountMenu.tsx:34-35` la cierra si la cuenta deja de ser admin. `AdminPage.tsx:25` toma el foco en su título | La ruta se decide al navegar y la sesión puede cambiar después: la entrada es un componente que mira la sesión. El navegador enfoca `#main` sólo si la página no tomó el foco |
| 24 | T031, la lección | `route-lesson.spec.ts:63` usa `toBeHidden()`, que pasa con la región montada y vacía (alto 0; comprobado) | No se edita ese E2E. Cambia `RoutePage.spec.tsx:227`, que es de Vitest |

**Las specs de Vitest que el plan no nombra:**
- **cambian con el corte:** `boot-wiring.spec.ts` (monta la raíz en lugar de cuatro `div`; el caso «reloads when the access link was already there…» deja de poder pasar), `access-tokens.spec.ts`, `progress-stage.spec.ts` y la ruta en `app-progress-backup.spec.ts`;
- **se mudan:** `register-lab.spec.tsx` (6) y `register-campaign.spec.tsx` (9 de 10) a `routes/page-entries.spec.tsx`; `watch-sync.spec.tsx` y `url-state.spec.tsx`, con su módulo.

## 2. Lo que se retira hoy

| Global | Lo leen en `frontend/` | Lo leen en `qa/` y `tools/` |
| --- | --- | --- |
| `TallerLab` | `app.js`, `register-campaign`, `register-systems` y `register-project-kit` | `boot-check`, `lab-state-check`, `project-kit-check`, `import-cases` y `app-shell-harness` |
| `TallerCampaignEngine` | `app.js:28`, `lab-api.ts` y `register-campaign` | `boot-check`, `campaign-check`, `campaign-content-check`, `lab-state-check` e `import-cases` |
| `TallerSystemsEngine` | `lab-api.ts:39` y `register-systems` | `boot-check`, `systems-check`, `lab-state-check` e `import-cases` |
| `TallerCampaign`, `TallerSystems`, `TallerAtlas`, `TallerRoute`, `TallerLibrary`, `TallerProjectPage` y `TallerMethodPage` | `app.js:98-124`; `TallerSystems.init`, `:32` | `boot-check` y `app-adapters` |
| `TallerProjectKit` | `register-systems.tsx:97` (`download`) | `project-kit-check` (`files` y `archive`) |
| `GUIDE_DATA` | `app.js:22` | `guide-content-check`, `curriculum-ids-check`, `app-shell-harness` y `boot-harness` |
| `RUST_*` y `GO_*` (`LAB`, `QUESTS`) | `lab-api.ts:60-63` | `content-check`, `campaign-check`, `campaign-content-check`, `curriculum-ids-check`, `project-kit-check`, `systems-check`, `systems-infra-check` y `lab-state-check` |
| `RUST_CAMPAIGN` y `GO_CAMPAIGN` | `app.js:13` y `:47` | `campaign-check`, `campaign-content-check`, `curriculum-ids-check` e `import-cases` |
| `SYSTEMS_<D>` y `SYSTEMS_<D>_LABS` | `register-systems.tsx:51-54` y `lab-api.ts:64-67` | los cinco `systems-*`, `content-check`, los dos de campaña, `curriculum-ids-check`, `project-kit-check` e `import-cases` |
| Todos los de catálogos | — | `dist-content-check`, por `tools/content/dump-globals.ts` |

**Archivos que se borran en el corte:**
- `frontend/app.js` y `app/legacy/` (19 archivos y 4 specs; tres se mudan: `lab-api.ts`, `url-state.tsx` y `watch-sync.ts`);
- `app/boot/`: `legacy-views.ts`, `gate-view.ts`, `boot-failure.ts` y sus specs, y `session-view.spec.ts`. De `session-view.ts` queda la interfaz;
- `app/account/mount-account-root.tsx`. `AdminDialog.tsx` se va con la administración;
- `tools/content/dump-globals.ts`;
- `qa/`: `boot-check`, `app-shell-check`, `load-order-check` y `dist-content-check` (§6, decisión 1);
- `qa/lib/`: `app-adapters`, `boot-harness`, `app-shell-harness`, `fake-dom`, `legacy-sources`, `content-server` y `publish-content-fixture`; `evaluateBuiltPage` de `built-page.ts`; `bundleApp`, `withContent` y lo que quede sin uso en `sources.ts`.

**Lo que rompe el corte en `qa/`, medido:** 19 checks. Son los cuatro que se borran, `csp-guard-check`, `seams-guard-check` y los 13 que leen globals. Los otros web siguen en verde.

**Restos de texto:** cuatro comentarios citan `boot-check` (`content-gate.ts:49`, `session-gate.ts:27`, `attempt-budget.ts:14` e `indexeddb-copy-store.ts:22`). En las dos compuertas, que no cambian su lógica (FR-038), el diff es sólo ese comentario. `docs/architecture.md:121` y `qa/AGENTS.md:34` y `:79` recomiendan `dump-globals`: alcanza con comparar `build/curriculum.json` antes y después.

## 3. Cómo partirlo

Los dos carriles escriben archivos disjuntos y ninguno espera al otro: el corte es el único que usa a los dos. La base queda en verde después de cada tarea, salvo entre el commit rojo del corte y el corte.

**C0 · Coordinador, un commit previo.** En `qa/lib/seams-guard.ts` se suman a `INDEX_OWNERS` `app/shell/shell-state.ts` (`guide`), `app/routes/page-engines.ts` y `app/legacy/lab-api.ts` (`campaign` y `systems-workshop`). Un dueño que todavía no existe no molesta (probado: `seams-guard-check` sigue en 33), y así ningún carril toca el guard. También entran las cuatro E2E nuevas de §4 (riesgos 4, 7, 8 y 9): pasan contra la base y fallan si el corte se olvida de eso.

### Carril P · las páginas y `qa/`

| Tarea | Qué | Cómo se sabe |
| --- | --- | --- |
| P1 | Los diez checks que leen catálogos, modelos o un motor solo pasan a `curriculumDocument()`, a `entities/systems-simulation` y a `qa/lib/app-modules.ts` (`loadCampaignEngine` y `loadSystemsEngine` devuelven el motor). `import-cases.ts` usa los parsers de las entidades: dan las secciones congeladas en los tres casos (comprobado) | El mismo resultado: `campaign-check` 34, `systems-check` 46, `systems-lowlevel` 15, `systems-pc` 13 y los demás con su línea final |
| P2 | `app/routes/project-kit.ts` con `createProjectKit(lab)`. `register-project-kit.ts` lo usa hasta el corte y `project-kit-check` lo importa con su laboratorio falso | 11 en verde |
| P3, después de P1 | `lab-api.ts` sin `window`, todavía en `app/legacy/`. `loadLab(context, content)` en `app-modules.ts`. Sin P1 rompe `import-cases-check` | `lab-state-check` 33; `boot-check` 45 y `app-shell-check` 20, sin tocarlos (comprobado) |
| P4 | `page-engines.ts` y `page-entries.tsx`, sin montar, con las 15 pruebas de los adaptadores y G3 («initCampaign hands the campaign engine both catalogs and the saved lab evidence») | Vitest |

### Carril S · el shell, todo nuevo y sin montar

| Tarea | Qué |
| --- | --- |
| S1 | `router/navigator.ts` y `router/linked-language.ts` |
| S2 | `shell/toast.ts`, `menu-counts.ts` y `shell-state.ts` |
| S3 | `shell/`: `NavigationMenu`, `Sidebar`, `LanguageSwitch`, `SkipLink`, `ToastRegion` y `Shell` |
| S4 | `boot/boot-screens.ts`, `boot/MainScreen.tsx`, `boot/shell-stage.ts` y `root/RegionBoundary.tsx` |
| S5 | `#quiz-feedback` montada (T031 y T032). No depende de nada; la prueba con lector de pantalla es del usuario |

### El corte (coordinador)

1. **En rojo:** `views.spec.ts:88`; `shell-changes.spec.ts` (sin conteos y con el salto durante la carga; las dos fallan contra la base y pasan con el prototipo); `boot-stages`, `boot-modules`, `main-entry`, `access-tokens`, `progress-stage` y `boot-wiring`.
2. **Un commit:**
   - **nuevos:** `router/app-navigator.ts` (la instancia, `chooseLanguage`, `redraw` y `exportProgress`), `root/AppProviders.tsx`, `root/AppRoot.tsx`, `boot/boot-stages.ts`, `boot/fail-boot.ts` y `boot/start-taller.tsx`;
   - **cambian:** `main.tsx`, `index.html`, `account-stages.ts`, `content-stage.ts`, `access-tokens.ts`, `progress-stage.ts`, `AccountRoot.tsx`, `run-checks.ts`, `csp-guard-check.ts` y el guard con sus fixtures. `content-gate.ts` y `session-gate.ts` no cambian su lógica;
   - los borrados y las mudanzas de §2.
3. **La documentación.**

### Después, en su propio PR: la administración como ruta

Es lo único que edita más pruebas que F10-A1. Con el prototipo fallan exactamente los cinco escenarios que nombraba el plan y pasan los otros 112 de administración, cuenta e higiene. Suma a `url-grammar` lo de T016, y al navegador, `resolve(route)` y `previous()`.

### Las firmas que consume el corte

```ts
// Carril P · app/routes/
export const systemsModels: SystemsModelRegistry;
export function allWorkshops(content: Pick<Content, 'workshops'>): SystemsWorkshop[];
export function initCampaign(content: Pick<Content, 'campaign'>): string; // el aviso de carga, o ''
export function initSystems(content: Pick<Content, 'workshops'>): string;
export function refreshCampaign(): void;
export function refreshSystems(): void;

export interface PageContext {
  readonly language: GuideLanguage;
  notify(message: string): void;
  redraw(): void;
}
export function enterPage(view: View, context: PageContext): ReactElement;
export function leavePages(): void; // labRunner.abort() y stop(), en cada dibujo
export function createProjectKit(lab: KitLab): ProjectKit; // { files, archive, download }
// lab-api.ts conserva lo que exporta; el corte lo muda a app/lab/.

// Carril S · app/router/
export interface NavigationState {
  readonly view: View | null; // null hasta que corre la etapa del shell
  readonly page: ReactElement | null;
}
export interface NavigatorEnvironment {
  readonly location: Pick<Location, 'href' | 'hash' | 'search'>;
  addEventListener(type: 'hashchange' | 'popstate', listener: () => void): void;
  scrollToTop(): void;
  focusMain(): void;
}
export interface NavigatorSteps {
  syncLinkedLanguage(view: View, search: string): void;
  leavePages(): void;
  beforeEachPage(): void;
  enter(view: View): ReactElement;
}
export interface Navigator {
  readonly state: StoreApi<NavigationState>;
  start(): void;
  redraw(): void;
}
export function createNavigator(environment: NavigatorEnvironment, steps: NavigatorSteps): Navigator;
export function linkedLanguage(view: View, search: string, catalog: LinkedLanguageCatalog): GuideLanguage | null;

// Carril S · app/shell/
export const toastState: StoreApi<{ message: string; visible: boolean; count: number }>;
export function notify(message: string): void;
export type MenuCounts = Readonly<Partial<Record<View, number>>>;
export function menuCounts(content: Pick<Content, 'campaign' | 'workshops' | 'lab' | 'quests' | 'cores' | 'guide'>, language: GuideLanguage): MenuCounts;
export interface RouteSummary {
  readonly language: GuideLanguage;
  readonly done: number;
  readonly total: number;
  readonly percent: number;
  readonly keptInBrowser: boolean;
}
export function openRoute(guide: GuideData): string;
export function currentLanguage(): GuideLanguage;
export function setLanguageInMemory(language: GuideLanguage): void;
export function saveRoute(): void;
export function useRouteSummary(guide: GuideData | null, sync: Pick<ProgressSync, 'state'>, store?: RouteStore): RouteSummary | null;
// <Sidebar view counts summary accountStatus onExport />
// <LanguageSwitch active onChoose />
// <Shell sidebar languageSwitch sessionStatus accountEntryRef noticesRef>{página}</Shell>
// <SkipLink /> y <ToastRegion />

// Carril S · app/boot/ y app/root/
export type MainScreen =
  | { kind: 'none' } | { kind: 'loading-content' } | { kind: 'loading-progress' }
  | { kind: 'content-failed'; failure: ContentFailureKind; retry(): void }
  | { kind: 'boot-failed'; reload(): void };
export const bootScreens: StoreApi<{ connecting: boolean; main: MainScreen }>;
export const gateView: GateView;       // content-gate.ts
export const sessionView: SessionView; // session-view.ts
export const progressView: SessionView;
export function showBootFailed(reload: () => void): void;
export interface ShellStageSteps {
  openLab(): string; openRoute(): string; openCampaign(): string; openSystems(): string;
  startNavigation(): void; notify(message: string): void; watchSync(): void;
}
export function createShellStage(steps: ShellStageSteps): BootStage;
// <RegionBoundary message fallback? onFailed?>…</RegionBoundary>
```

**Reglas que no se ven en las firmas:**
- `Sidebar`, `LanguageSwitch` y el menú reciben `null` o `{}` antes del contenido, y entonces no dibujan conteos, avance ni `aria-pressed`.
- El orden de `draw` es desmontar, `leavePages`, `beforeEachPage`, `enter` y dibujar, con dos `flushSync`. Cada `flushSync` lleva su `eslint-disable` con motivo.
- `RegionBoundary` es una clase, porque React no tiene otra forma; el lint la acepta. `createRoot` lleva `onCaughtError` vacío: si no, React registra el error dos veces y la red lo rechaza.
- Las pruebas que cita la tabla de F10a conservan su nombre, salvo la de las etapas: «the stages run as tokens, session, content, progress and shell».

## 4. Los riesgos y quién los ve

| # | Qué se puede romper | Qué lo detecta |
| --- | --- | --- |
| 1 | Los almacenes se abren fuera del espacio de la cuenta | F10a: `boot-order.spec.ts:59`; `progress-sync.spec.ts` |
| 2 | Cerrar la pestaña pierde cambios sin preguntar | `sync-unload.spec.ts` |
| 3 | Las invitaciones y los restablecimientos recargan en bucle | `invitation`, `reset-password` y `access-hygiene.spec.ts:62`, `:73` y `:92` |
| 4 | Un error de dibujo se lleva el taller entero | F10a: `boot-order.spec.ts:90`, por página. Por el shell: `shell-safety.spec.ts`, «content that the shell cannot read…» |
| 5 | La Biblioteca pierde un filtro o cierra un detalle | `library.spec.ts:456` y `:717` |
| 6 | Un alumno ve las cuentas al ingresar sobre la sesión vencida de un admin | `admin-resilience.spec.ts:44` |
| 7 | Otra cuenta ingresa desde la administración y se pierden cambios en memoria | Se sumó antes del corte: `sync-other-account.spec.ts` lo prueba sólo desde «Tu cuenta», Método y el laboratorio. `admin-other-account.spec.ts` |
| 8 | Un «Borrar todo» que termina con otra vista abierta la redibuja, y el foco cae a `<body>` | Se sumó antes del corte: sacar esa línea no hace fallar ninguna de las E2E de Método ni del shell. `shell-safety.spec.ts`, «a reset that ends over another view…» |
| 9 | Un aviso igual al anterior no se vuelve a escribir, y el lector de pantalla no lo repite: hoy `textContent` crea otro nodo, y React no toca un texto que no cambió | Se sumó antes del corte: `shell-safety.spec.ts`, «a notice equal to the previous one…». Por eso `toastState` lleva `count`, que es la clave del texto |
| 10 | En la primera visita, la pantalla queda en blanco mientras baja el script | Nada lo mide: §6, decisión 2 |

Las cuatro que se sumaron pasan contra la base y contra el prototipo, y fallan cuando le saco al prototipo lo que cuidan.

## 5. Lo que el plan pide y ya no hace falta

- **T015,** el inventario: es este documento.
- **«Si gana una librería»,** entera, y `mountKey` y `ready` del navegador: `view === null` dice lo mismo.
- **T024:** `app-progress-backup.ts` ya importa todo. Sobran `LEGACY_SURFACE`, `syncCampaign`, `syncSystems` y el renombre de `progress-areas.ts`.
- **La falla y la espera de la sesión** en T021 (`SessionFailure`, el temporizador del 429 y `formatWait`): desde A3 las resuelve la compuerta.
- **El paquete único de `qa/`** para todos los checks (T025).
- **`route-summary.ts`,** que duplicaba los selectores del recorrido, y `atlas-sessions.ts`, `campaign-session.ts` y `campaign-missions.ts` como archivos: son tres variables y una función de `page-entries.tsx`.
- **El arreglo intermedio de F10-A1 en `app.js`** (T026, paso 3): el shell nuevo no pone ese atributo.
- **Editar `route-lesson.spec.ts`** (T031).
- **Medir `importMeta` y `dynamicImports`:** sin `vite-plugin-singlefile`, `build-check` ya exige un solo módulo.
- **El barrido de estilo computado** (T033): F10b no mueve CSS y el DOM es el mismo. Alcanza con comparar el DOM. Es una inferencia: el barrido no lo corrí.

## 6. Decisiones del usuario (2026-12-25)

1. **`dist-content-check` se retira entero.** Reemplaza la decisión del 2026-10-28 («las pruebas sobre el archivo servido»): A3 sacó ese archivo. Las 17 porciones las comprueba en un navegador `content-api.spec.ts`, y el resto, `session-stage.spec.ts` y `build-check`.
2. **El primer cuadro dice «Cargando el taller…».** Desde C4 el script baja aparte: a 1,6 Mbit/s y sin caché, el menú pasa de verse a los 0,1 s a los 2,9 s. La línea vive dentro de `#app-root` y React la reemplaza.
3. **Atrás en la administración** cierra también los enlaces de una tanda que estén a la vista. «Reenviar» genera otro.
4. **Los E2E existentes que se editan,** y ningún otro:
   - En F10b: `views.spec.ts`, «KNOWN DEFECT (new, found by F1): <body> carries aria-pressed because [data-language] matches it», y `route-steps.spec.ts`, «the keyboard opens the modules, checks a step, opens a lesson and chooses a duration», que esperaba a que el diálogo se ocultara y no a que devolviera el foco.
   - En la administración:
     - `admin-entry.spec.ts`, «opens the administration on «Cuentas» without changing the URL or the history», «closes with Esc, gives the focus back to «Tu cuenta» and leaves nothing behind» y «closes with «Cerrar» too»;
     - `admin-layout.spec.ts`, «disables an account with the keyboard only and the focus comes back to the row» y «keeps no name, email or link in the browser after inviting»;
     - y `AdminPage.open()` en `qa/e2e/pages/admin.ts`.

   - Aprobado después de la revisión: las cuatro aserciones de `session-stage.spec.ts` que buscaban `window.TallerLab`, que ya no podían fallar. Miran si el shell tomó el idioma del recorrido, que llega con la primera página.
   - Aprobado el 2026-12-27: la última línea de `admin-other-account.spec.ts`. Quien ingresa en lugar de un admin y no tiene el rol ve «Mi recorrido», como en FR-042.

   `admin-entry.spec.ts:12` sigue pasando, pero busca un botón que ya no existe: `admin-route.spec.ts` tiene que comprobar que el alumno tampoco ve el enlace.
5. **El lector de pantalla,** antes y después de S5 (X2), sigue siendo del usuario.

## 7. Lo que no comprobé

- React Doctor (no está instalado acá), la imagen de Docker y el recorrido de la CSP contra Nginx (`qa/e2e/stack/`).
- Las specs de Vitest nuevas: el prototipo no las tiene, salvo `boot-modules.spec.tsx`, que pasa.
- Otro navegador que no sea Chromium, ni un lector de pantalla: del aviso repetido comprobé que el texto se vuelve a escribir, no que se lea.
- La red entera sobre el prototipo de la administración: corrí administración, cuenta e higiene.
- `npm test` entero sobre el prototipo: los checks que cambian se adaptan en P1 a P3, y sólo adapté dos.
