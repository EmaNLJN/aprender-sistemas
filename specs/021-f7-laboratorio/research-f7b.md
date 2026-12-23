# Research: F7b · La vista del laboratorio

**Feature**: [spec.md](./spec.md) (spec 021, la parte F7b de P2) | **Plan**: [plan-f7b.md](./plan-f7b.md) | **Fecha**: 2026-10-28

Este documento junta las decisiones técnicas de F7b con sus alternativas, la tabla de las consultas a Context7 y lo que se midió. El plan remite acá con la sigla de cada decisión (R1 a R17). R17 es la enmienda del 2026-10-28, que alinea el plan con lo que F7a fijó al implementarse.

F7b se apoya en tres planes que todavía no están en `master`; se citan sin enlace:

- **F7a:** `specs/021-f7-laboratorio/plan.md` y `contracts/run-exercise.md` de la rama `plan/f7a-laboratorio`;
- **F5:** `specs/018-f5-sistemas/plan.md` y `contracts/taller-systems.md` de la rama de su plan;
- **F6:** `specs/019-f6-campana/plan.md` y `contracts/campaign-interfaces.md` de la rama de su plan.

## Cómo se verificó

Se planificó sin tocar el código de `master` y sin descargar nada. El prototipo se armó en una copia descartable, fuera del repositorio, con el `node_modules` de otro worktree enlazado y el Chrome Headless Shell que ya estaba en la caché de Playwright:

- **La base del prototipo** es la copia en la que el plan de F7a corrió entero (`master` con F2a, A2 y F2b, más todo F7a), con su propio `git init`. Contra esa base corrieron los 184 E2E de F1, A2 y F7a antes de tocar nada.
- **F5 y F6 no existen como código.** El prototipo los simula en dos commits aparte, que no son parte del plan:
  - `missionTypeLabel` en `entities/campaign`, con el texto que fija el contrato de F6 (su §1);
  - los métodos que sólo leía el laboratorio salen de `frontend/campaign.js` y `frontend/systems.js`, que hacen de los adaptadores de F5 y F6.

  Los diffs de T027 sobre `register-systems.tsx`, `campaign-bridges.ts` y `register-campaign.tsx` se escribieron contra el código que traen los planes de F5 y F6, y **no corrieron**.
- **El prototipo es el plan.** Cada archivo nuevo y cada diff de F7b que trae el plan corrió así como está escrito, formateado con Prettier.
- **Lo que corrió sobre el estado final:**
  - `npm test` en verde: 37 checks; 45 archivos y 878 pruebas de Vitest (5 archivos y 35 pruebas nuevas, todas de modelo);
  - `npm run typecheck`, `npm run lint` (0 errores, 19 avisos) y `prettier --check`;
  - `npm run build`;
  - los E2E: **193 de 193** (los 123 de F1 y A2, los 61 de F7a sin editar y 9 nuevos). El prototipo tenía los 61 que preveía el plan de F7a; la implementación tiene 62, porque `lab-run.spec.ts` pasó de 13 a 14 (R17);
  - los 7 E2E de X1 contra el legacy de F7a: **7 en rojo, cada uno por la razón de X1** (el foco que se pierde, el panel que se cierra o el estado del filtro sin la búsqueda);
  - las cinco comparaciones únicas de quickstart-f7b.md §3, todas con 0 diferencias fuera de la lista:
    - el DOM, en 39 estados, con los seis del revisor;
    - las trazas de los exploradores, en los 274 ejercicios (720 pasos);
    - el barrido de estilo computado, en 468 capturas;
    - las escrituras de 22 secuencias, con 51 `set taller-laboratorio-v1` iguales byte a byte (SC-003);
    - la exportación de las tres fixtures congeladas después de recorrerlas, sin escrituras (SC-012);
  - los 11 diffs del plan, que se aplican con `git apply`, en orden, sobre la base de F7a;
  - el control negativo del barrido: un texto partido en `.topic-fraction` da 784 diferencias a 1200 px, y el DOM ninguna;
  - las mutaciones, cada una detectada por la prueba que la vigila:
    - `replaceText` sin la anotación: fallan dos E2E de F7a que cuentan las escrituras;
    - el `select` del explorador genérico sin el foco explícito: falla su E2E de F7a;
    - `window.TallerLab` congelado: fallan dos escenarios de `boot-check`, que espía `init`;
    - `lab-api.ts` con el índice de `entities/campaign`: fallan el aislamiento de `lab-state-check` y R4 de `seams-guard-check`;
    - el registro vacío creado aunque haya bloqueo, el nivel reiniciado al cambiar de idioma y el estado del filtro sin la búsqueda: falla, en cada caso, su spec de modelo.
- **Lo que no corrió:**
  - las specs de componente (jsdom y Testing Library no estaban instalados al planificar y no se descargó nada; desde #67 están en `master`: R15);
  - los diffs sobre los archivos de F5 y F6;
  - la rama B de C4 (A4 no tiene plan);
  - Docker, la CI, macOS y la comprobación con lector de pantalla (X2), que es del usuario.

## Línea base de planificación

Medida en la copia con F7a. T018 la vuelve a medir sobre la base real (`master` con F7a, F5 y F6, sobre 431c9d90), y el plan espera cada conteo como un delta sobre esa medida (R17).

| Qué | Valor |
| --- | --- |
| `npm run lint` | 0 errores, 32 avisos |
| Avisos de los tres archivos legacy | 13: en `lab.js`, `render` 13, `mapHTML` 14, `exerciseHTML` 11 y los demás que dejó F7a; en `lab-explorers.js`, `body` 26; en `quest-explorers.js`, `robotBody` 16, `packetBody` 22 y `act` 19 |
| E2E | 184: 106 de F1, 17 de A2 y 61 de F7a (con el plan de F7a; la implementación deja 185, con 62 de F7a) |
| `npm test` | 39 checks; 40 archivos y 843 pruebas de Vitest |
| `lab-state-check` | 39 escenarios |
| `dist/index.html` | `html.length` 1 144 712 |
| Aporte al paquete de `main.tsx` (esbuild minificado, `metafile`) | `lab.js`, `lab-explorers.js`, `quest-explorers.js` y `register-editor.ts`: 66 773 bytes |

**Después del prototipo:**

| Qué | Valor |
| --- | --- |
| `npm run lint` | 0 errores, 19 avisos: salen los 13 de los tres archivos y no entra ninguno |
| E2E | 193: los 184 y 9 nuevos (`lab-react.spec.ts` 7 y `lab-explorer-focus.spec.ts` 2); sobre la implementación de F7a, 194 |
| `npm test` | 37 checks (salen `lab-bridge-check` y `quest-explorers-check`); 45 archivos y 878 pruebas de Vitest |
| `lab-state-check` | 33 escenarios (R10) |
| `load-order-check` | 21 imports, 16 restricciones de orden y 1 de etapas |
| `dist/index.html` | `html.length` 1 160 293 (+15 581) |
| Aporte al paquete | `pages/lab` 82 539 bytes y el adaptador 1 971: +17 737 sobre los 66 773 que se van (R12) |

## R1. La raíz de composición, partida en dos módulos (FR-009, FR-014, FR-044 y riesgo 12)

**El problema.** La raíz que hoy es `lab.js` hace dos cosas: publica los ocho métodos que no dibujan (`init`, `loadWarning`, `getExercises`, `exportState`, `planImport`, `applyImport`, `backups` y `reset`) y dibuja. Los checks evalúan la primera parte junto con `register-campaign-engine.ts` y `register-systems-engine.ts` (`qa/lib/import-cases.ts`, `lab-state-check`). Si el adaptador empaquetara la página, que importa los índices de los motores, el contexto del check terminaría con dos motores (spec de F2, FR-018).

**Decisión.** Dos módulos, el patrón de F6 (`campaign-bridges.ts` y `register-campaign.tsx`):

- **`frontend/src/app/legacy/lab-api.ts`**, sin React:
  - es el dueño del índice de `entities/exercise` (`INDEX_OWNERS.exercise` pasa de `lab.js` a este archivo);
  - crea el runner de F7a con el adaptador de los Playgrounds y `buildPlaygroundProgram`: son las dos líneas que cambia A4;
  - guarda la sesión del laboratorio entre montajes;
  - exporta `labApi`, con los ocho métodos.

  `reset` borra el almacén, deja la sesión en el mapa y aborta la ejecución sin evaluar la vista ni un motor (FR-014 y FR-021).
- **`frontend/src/app/legacy/register-lab.tsx`** monta la página y publica `window.TallerLab = { ...labApi, mount, unmount }`. Es el único que importa `pages/lab`.

**Las dependencias del runner llegan por `window`.** El runner necesita el bloqueo, si el ejercicio es una misión y las dos sincronizaciones. `lab-api.ts` está en `app/`, así que R4 no lo deja importar el índice de un motor: los lee de `window.TallerCampaignEngine` y `window.TallerSystemsEngine`, que quedan hasta F10, al llamar y nunca al evaluarse. `syncSystems` y `syncCampaign` son `engine.syncLab(labStore.exportState())`, lo mismo que hacen hoy `TallerSystems.sync()` y `TallerCampaign.sync()`. El bloqueo usa `campaignLock` de la página, una función pura que recibe el motor por parámetro y llega por `pages/lab/composition.ts`, una entrada sin vista ni motor.

**La lectura de FR-009.** La spec pide que la página reciba «el puerto de transporte» por props. La página recibe el runner que la raíz armó con ese puerto. El contrato de F7a ya lo dejaba así (§6: «En F7b la raíz pasa al adaptador de `app/legacy/` y llega a la página por props»), y es lo que permite que `reset` aborte sin la página. La vista sigue sin importar ningún adaptador.

**Alternativas descartadas:**

- **Un solo módulo:** arrastra React, la página y los dos motores a cada check que carga `TallerLab`.
- **El runner dentro de la página**, con un registro de la ejecución activa en la sesión para que `reset` la aborte: suma un canal entre módulos sólo para un caso que la interfaz no alcanza (con «Borrar todo» en Método, el laboratorio ya está desmontado y la ejecución abortada).

## R2. La sesión del laboratorio (FR-020)

**Decisión.** Es un valor inmutable con funciones puras (`pages/lab/model/lab-session.ts`): el ejercicio elegido, el modo, la fase, los filtros del mapa, el enlace de la misión, los modelos visuales, el explorador de laboratorio y los de misión. La guarda `lab-api.ts` entre montajes; la página la recibe como `initialSession`, la lleva en `useState` y avisa cada cambio con `onSessionChange`, como el Atlas.

- **Las reglas de hoy** son funciones con nombre y spec:
  - `openLabSession` es el `mount` de `lab.js`: el cambio de idioma reinicia el ejercicio, el modo, la fase, la búsqueda y «Repasar pendientes», no el nivel ni «Clásicos y sistemas» (rareza 1), y un enlace no reinicia los exploradores (rareza 2);
  - `openExerciseSession` reinicia los modelos visuales y los exploradores;
  - `clearSelection` es el `reset` de hoy.
- **El enlace de la misión** (`?campana` y `?sistema`) se lee al montar y vive en la sesión mientras se está en un ejercicio; el mapa lo borra. Hoy se relee de `location.search` en cada redibujo, y la URL lo pierde al pasar al mapa: guardarlo en la sesión da lo mismo sin leer una URL que la página escribe después del dibujo.

**Por qué no Zustand.** `AGENTS.md` lo reserva para estado complejo o compartido entre funcionalidades. La sesión tiene un solo dueño, la página, y un solo lector fuera de ella, el adaptador, que sólo la guarda. El Atlas resolvió lo mismo con `useState` y `onSessionChange`.

## R3. La URL sin nuqs (FR-035)

**Decisión.** La página escribe con `withLabQuery` y `history.replaceState` en un efecto atado al modo, el ejercicio y la fase. No usa nuqs, aunque F5 o F3 lo instalen. Es la decisión 1 del informe.

**Por qué.**

- **La fuente de verdad es la sesión, no la URL** (FR-020). La URL se lee al montar y después sólo se escribe. Si el alumno vuelve al laboratorio desde el menú (`?#laboratorio`, sin query), hoy reabre el ejercicio que tenía, y la URL vuelve a tenerlo. Con nuqs la query sería la fuente de verdad y ese caso abriría el mapa.
- **La URL tiene que salir carácter por carácter igual.** `withLabQuery` borra `campana` y `sistema` en el mapa, claves que la página no maneja como estado. F5 midió tres diferencias de nuqs con la URL de hoy (su R2): conserva las claves ajenas, conserva su orden y no codifica `/`, `:`, `,` ni lo que no es ASCII.

**Alternativa descartada.** nuqs para `ejercicio` y `paso`, con la sesión como respaldo: dos escritores de la misma query.

## R4. El hook del editor (FR-040 a FR-042, D2 y D5)

**La API de CodeMirror 6** que fija el lockfile (`@codemirror/view` 6.43.13 y `@codemirror/state` 6.7.6), consultada con Context7:

- `new EditorView({ parent, doc, extensions })` agrega su DOM al final de `parent`;
- `EditorView.updateListener` recibe cada `ViewUpdate`, con `docChanged` y sus `transactions`;
- `Annotation.define<boolean>()` marca una transacción, y `transaction.annotation(tipo)` la lee;
- `view.dispatch({ changes, annotations })` reemplaza el texto, y `view.destroy()` lo desmonta.

**Decisión.**

- **`createCodeEditor(parent, options)`** (`shared/ui/code-editor/create-code-editor.ts`) reemplaza a `mountCodeEditor(textarea)`. Conserva el tema, el resaltado, el autocompletado, los snippets, Tab y Mayús+Tab, Ctrl/⌘ + Enter, Esc, el tope y el nombre accesible.
- **`replaceText`** marca su transacción con una anotación, y el `updateListener` no llama a `onChange` para ella. Sin eso, «Restaurar inicio» guardaría dos veces: la del manejador y la del cambio del editor.
- **`useCodeEditor(options)`** crea el editor en un `useLayoutEffect` sobre un `div` que React dibuja sin hijos, así que React nunca reconcilia el DOM de CodeMirror (FR-041). Los callbacks pasan por `useEffectEvent` (React 19.2): el editor ve siempre el último `onChange` sin recrearse en cada tecla. El texto inicial se toma una vez (`useState`). El editor se destruye al desmontar, y `CodePhase` se desmonta al cambiar de fase o de ejercicio.
- **D2 y D5:** sale el `textarea` de respaldo con su numeración y su Tab de cuatro espacios, `register-editor.ts` y `window.TallerEditor`. El `div.editor-wrapper` lleva `cm-enhanced` desde el dibujo, así que el estilo computado es el de hoy con el editor montado; el `pre#lab-line-numbers` y el `textarea#lab-code`, ocultos, son diferencias listadas del DOM (FR-064).

**Si CodeMirror lanza al montarse** (no se observó nunca), el hook lo registra con `console.error('No se pudo mostrar el editor de código.', error)` y la fase queda sin editor, como pide la spec en sus casos borde. El resto de la página sigue dibujada.

**Sin spec de jsdom.** CodeMirror en jsdom no está verificado (riesgo 3) y jsdom no está instalado. Lo fijan los E2E de F7a, que cuentan las escrituras: «each key saves…», «restoring the starter saves it once…» y «loading the solution asks first, saves once…», más el teclado (Ctrl/⌘ + Enter dos veces, Esc). La spec de `CodePhase` reemplaza el hook por su interfaz.

**Alternativas descartadas:** el `onChange` de React sobre el `textarea` oculto (la spec lo descarta) y recrear el editor con cada `onChange` nuevo (lo destruye en cada tecla).

## R5. Los motores y los puentes como datos (FR-037 a FR-039)

**Decisión.**

- **Se refrescan en memoria** (`refreshFromLab`) al montar, dentro de `enterLab`, y después de cada escritura de un manejador de la página (`saveLab`), nunca al dibujar ni con `syncLab`. `refreshFromLab` no escribe ni sube la revisión, y sólo crea registros con evidencia que aprueba, así que refrescar más seguido que hoy (hoy, en cada redibujo) no cambia nada que se guarde.
- **Se sincronizan** después de una ejecución (el runner) y de una predicción (`syncAfterPrediction`), con los textos de hoy.
- **La página lee los motores** desde los índices de sus slices y se suscribe a sus revisiones con `useStore` y un selector chico.
- **Los talleres llegan por props, desde el contenido.** El supuesto F5-S2 no alcanza: `systemsEngine.list()` y `get()` crean en memoria el registro de cada taller que tocan (`record()` en `create-systems-engine.ts`). Con `list()` en el dibujo, la sincronización siguiente guardaría 25 registros vacíos en `taller-systems-v1`, y los E2E de F7a que cuentan las escrituras de una predicción fallarían. El adaptador arma la lista desde `getContent().workshops` (`pc`, `lowlevel`, `infra` y `play`). El contexto de un núcleo llama a `systemsEngine.get(taller, lenguaje)` sólo para el taller del enlace, como hoy.
- **El registro vacío (D1, FR-017)** se crea en `enterLab` al montar y en `openExercise`, después de guardar la selección y sólo si no hay bloqueo, como hoy: con bloqueo, `lab.js` no dibuja el ejercicio y no crea el registro.

## R6. Lo que cambia X1, por construcción (FR-023, FR-028, FR-031, FR-033 y FR-036)

React conserva los nodos que no cambian. Con eso, X1 sale solo:

- **Los paneles plegables** no reciben `open` salvo dos:
  - el caso propio, que lo toma una vez al montarse (`useState`) y no lo vuelve a tocar;
  - cada caso de prueba (`open={status === 'failed'}`), que React sólo reescribe cuando el estado cambia: se abre al pasar a fallar, se cierra al dejar de fallar y, si no cambia, queda como lo dejó el alumno.
- **«Otra pista»** no reemplaza el bloque de las pistas, así que la solución queda abierta.
- **El foco** queda en el botón pulsado («Repasar pendientes», la autoevaluación) porque el nodo no se recrea. Donde hoy el código lo mueve (la pista, las pestañas, abrir un ejercicio, los exploradores, el `select` genérico), la página hace lo mismo después de `flushSync`.
- **El estado del filtro** se deriva en el dibujo y dice «para tu búsqueda» siempre que hay búsqueda.

Los 7 E2E de `lab-react.spec.ts` lo fijan: en rojo contra el legacy de F7a y en verde con la página.

## R7. Un nodo de texto donde hoy hay uno (FR-064 y FR-065)

**El problema.** JSX parte el texto en un nodo por cada expresión: `{a}/{b}` son tres nodos. El navegador no aplica el kerning entre nodos, así que el ancho cambia en fracciones de píxel (`0/5` en `.topic-fraction`: 18,0156 px hoy y 18,0469 px partido). El barrido lo vio en 157 tarjetas de temas, en las pestañas, en el botón del desafío de hoy y en varios rótulos. Prettier hace lo mismo cuando corta una línea de JSX con `{' '}`.

**Decisión.** Donde hoy hay un solo nodo de texto, la página arma una plantilla (`` {`${a}/${b}`} ``). Es una regla del plan (T024) y la fija el barrido.

**El `<pre>`.** El analizador de HTML descarta el salto de línea que sigue a `<pre>`, y hoy esos tres bloques se escriben con `innerHTML`. Con la salida de error vacía, la del compilador empieza con un salto: hoy mide 82 px y con React, 100. `preformatted` descarta ese salto, con su spec.

**Lo que no se replica:** el mismo descarte en un `textarea`. Hoy, un borrador que empieza con una línea vacía la pierde al dibujarse, y la tecla siguiente guarda el texto sin ella. Es un defecto que existe sólo porque `innerHTML` rehace la vista (C2): la página conserva el texto guardado. Vale para el borrador, el caso propio y la explicación, y la vista previa muestra también esa línea, porque es el programa que se envía. Lo fija un E2E de `lab-react.spec.ts`.

**Otras diferencias con el legacy**, que aparecieron en la revisión y se aceptan:

- Ctrl+Z después de «Restaurar inicio» o de cargar la solución recupera el borrador anterior y lo guarda; antes no había deshacer. El cursor queda al final.
- Si se aprueba estando en «Explicá», «Próximo repaso» aparece en el momento.
- Abrir la solución con un resultado a la vista suma «Práctica con solución de apoyo.» en la revisión.
- Pulsar la pestaña activa ya no redibuja la vista.
- Con dos pestañas, las pistas, la vista previa y la autoevaluación muestran lo que trajo la fusión en el siguiente guardado.

**Con dos pestañas, el editor no sigue al registro,** igual que en el legacy: si la otra pestaña guarda un borrador, acá se ejecuta lo guardado aunque el editor muestre otro texto. Lo resuelve D1c, que avisa el cambio.

## R8. El diálogo de confirmación (FR-031, D3 y F9-Q4)

**Decisión.**

- `ConfirmDialog` vive dentro de `CodePhase` y cuelga de `<body>` con `createPortal`.
- Se crea al pedir la confirmación y se desmonta al cerrarse, al cambiar de fase o de ejercicio y al salir del laboratorio.
- Abre con `showModal()` en un `useLayoutEffect`, y la limpieza lo cierra.
- «Conservar mi código» cierra y devuelve el foco a quien lo tenía (`document.activeElement` al abrir). «Continuar» cierra y ejecuta la acción, que le da el foco al editor. Esc lo cierra el navegador.

**La diferencia con hoy:** `lab.js` crea el `<dialog>` la primera vez y lo deja cerrado en `<body>` para siempre. Con la página, cerrado no existe. Es una diferencia listada del DOM (FR-064).

**jsdom no implementa `showModal()` ni `close()`.** Context7 no lo confirma en la documentación de jsdom 29; la spec de `CodePhase` los reemplaza en `HTMLDialogElement.prototype`.

## R9. Las hojas (FR-011 y D4)

- **`git mv` sin editar:** `frontend/lab.css` pasa a `frontend/src/pages/lab/ui/lab.css` y `frontend/quest-explorers.css`, a `frontend/src/pages/lab/ui/quest-explorers.css`. Las dos líneas de `main.tsx` cambian en su lugar.
- **Una hoja nueva, `pages/lab/ui/lab-page.css`,** con las tres reglas que reemplazan los estilos en línea:
  - `.lab-reasoning { margin-top: 20px }`;
  - `.lab-reasoning > summary { font-size: 12px; cursor: pointer }`;
  - `.lab-copy-buffer { position: fixed; left: -9999px }`.

  Va aparte para que D4 («sin editar») siga siendo cierto, y se importa justo después de `lab.css`.
- **El estilo en línea ganaba a toda regla.** Ninguna regla de las hojas le pone `margin-top` a ese `details` ni `font-size` o `cursor` a su `summary`. El barrido lo confirma en «Explicá» con la sección abierta y cerrada.
- **El buffer de la copia** cuelga de `<body>`, fuera de la raíz. La regla es global, como todas las de las hojas.

## R10. Los checks (FR-015 y FR-063)

| Check | Qué cambia |
| --- | --- |
| `lab-state-check` | `loadLab` carga `lab-api.ts` con `runModule`, publica `labApi` en `window.TallerLab` y llama a `init()`. Los 24 de almacén no cambian. Los de pestañas pasan a usar el runner de `lab-api.ts` en lugar del DOM falso. Seis escenarios de vista pasan a specs. Queda en 33 (la tabla está en el plan, §6) |
| `quest-explorers-check` | Se retira: sus 47 aserciones ya tienen dueño (la tabla de la unidad 7 de F2b), salvo cinco que pasan a E2E y a la spec de la sesión |
| `lab-bridge-check` | Se retira: sus 21 escenarios leían HTML o métodos de los adaptadores que F7b retira. Pasan a `mission-bridges.spec.ts`, a `MissionContext.spec.tsx`, a las specs de F2b y a `systems-check` |
| `boot-check` | El laboratorio es una vista de React (como el Atlas). Las fuentes evaluadas solas son `lab-api.ts` y `register-lab.tsx`, con las mismas dos condiciones: no lanzan y no tocan el almacenamiento |
| `load-order-check` | El laboratorio de la cadena pasa a ser `register-lab.tsx`. Las restricciones son las mismas, sólo cambia la ruta |
| `seams-guard` | El dueño del índice de `exercise` pasa a `lab-api.ts`. Las fixtures que citaban `lab-explorers.js` y `quest-explorers.js` pasan a `app.js` y a `lab-api.ts`, con el mismo resultado esperado |
| `legacy-sources` | `LAB_SOURCE` apunta a `lab-api.ts`. Salen los cargadores de las interfaces de campaña y de Sistemas que sólo usaba `lab-bridge-check` |
| `app-adapters` | Sin cambios: `TallerLab` sigue con sus diez métodos |

**La comprobación de aislamiento** de F7a («lab.js bundles the lab store once…») pasa a `lab-api.ts`: la clave del laboratorio aparece una vez y las de campaña, Sistemas y recorrido, ninguna.

## R11. Los adaptadores de F5 y F6 (FR-013)

- **`register-systems.tsx` (F5)** deja de publicar `returnURL`, `missionIDs`, `exerciseContextHTML` y `refresh`. `refresh` sigue como función interna, porque la usa `mount`. Con eso salen sus imports del puente, de la gramática y del escape, y `mountedLanguage`. Quedan cinco métodos: `init`, `sync`, `mount`, `unmount` y `resetSimulations`.
- **`campaign-bridges.ts` (F6) se retira entero.** Existía para que `lab-bridge-check` pudiera cargar los puentes sin la página, y ese check se va. `refresh` y `sync` pasan a `register-campaign.tsx`, que sigue capturando `window.TallerCampaignEngine` al evaluarse. `window.TallerCampaign` queda con cuatro métodos (`mount`, `unmount`, `refresh` y `sync`), y el escenario de `boot-check` que F6 suma («…exactly the seven methods…») pasa a esos cuatro.
- **Lo que no se toca:** `TallerCampaign.refresh` y `sync` y `TallerSystems.sync`, porque los lee `app.js` (la spec, «Qué queda en `window.*`»).

## R12. El peso (FR-004 y SC-008)

| Medida | Valor |
| --- | --- |
| `html.length` con F7a | 1 144 712 |
| `html.length` con F7b | 1 160 293 (+15 581) |
| Lo que resta borrar el legacy (esbuild, minificado) | −66 773 bytes: `lab.js`, `lab-explorers.js`, `quest-explorers.js` y `register-editor.ts` |
| Lo que suma la página | +82 539 bytes de `pages/lab` y +1 971 del adaptador |
| Lo que resta sacar los métodos de HTML de `campaign.js` y `systems.js` | −1 506 bytes |

JSX pesa más que las plantillas de texto: cada elemento es una llamada con sus props. Quitar todo el legacy sin la página no es una medida útil: el árbol que sólo alcanzaba `lab.js` (CodeMirror, la feature y los modelos) cae con él, y el HTML queda en 510 815.

**El margen.** Los subpresupuestos de los otros planes, sobre la base de F7a, son: F3 +30 000 (con nuqs) o +15 000; F4 +10 000; F5 +40 000 (con nuqs) o +25 000; F6 hasta +15 000; F8 hasta +9 000. En el peor caso (nuqs una sola vez) suman 1 144 712 + 30 000 + 10 000 + 25 000 + 15 000 + 9 000 = 1 233 712, y con F7b, 1 249 293: deja 707 caracteres para F9 a F12 y A3. Es un hallazgo para el coordinador. **Resuelto el 2026-10-28:** el usuario subió `BOOT_SIZE_LIMIT` a 1 500 000 (#76, la opción (c) del informe del plan), y en el mismo peor caso quedan 250 707 caracteres. **El tope de F7b:** +17 000 sobre la base de T018, sin cambios. La pieza más grande del paquete es CodeMirror (535 kB), y su `basicSetup` es la palanca si hace falta; cambiarla no es de un port.

## R13. La rama de C4: A4 entra antes que F7b

**El predicado (T018):** `grep -c "createPlaygroundTransport(" frontend/lab.js` da 1 o más en la rama A (sin A4) y 0 si A4 ya cambió la raíz. Si da 0, es la rama B. El predicado del plan original contaba las líneas con `createPlaygroundTransport` o `buildPlaygroundProgram` y esperaba 2, pero la unidad 4 de F7a deja cuatro: las dos del import, `transport:` y `programBuilder` (`plan.md:5040-5075`; Prettier no junta el import, porque pasa de 100 columnas). El nuevo mira sólo la llamada, porque el import termina en coma, y no depende de cómo se escriban sus argumentos (R17).

**En la rama B**, F7b porta como comportamiento vigente lo que A4 dibujó en `lab.js` (la spec, FR-007 y criterio C4):

- **la raíz:** las dos líneas de A4 (su transporte y su constructor del programa) pasan de `lab.js` a `lab-api.ts` tal como están, y el runner se crea con el tipo de progreso de A4;
- **los textos:** los de «Textos que cambian» de la spec de A4 que ya estén en `lab.js` (los cuatro lugares que nombran el Playground y la línea de intentos sin el número) se copian a los componentes;
- **la espera:** la rama `running` de `reviewHTML` con los estados de A4 pasa a `RunningReview`. La línea de estado sale de la función de A4 que hoy la arma. «Cancelar ejecución» conserva su nodo en cada aviso de progreso, sin repintar la revisión (FR-039 de A4 y la nota del contrato de F7a, §2);
- **la red:** los E2E de A4 (los de F1 pasados al doble de `/api/runs` y los suyos) pasan sin editarse.

El plan no inventa el código de A4: sus textos y sus nombres salen de `lab.js` en la base. Lo fija una spec de componente («Cancelar ejecución» es el mismo nodo antes y después de un aviso). T025 sólo corre en la rama B.

## R14. Los E2E nuevos (FR-001, FR-036, FR-060, FR-061 y SC-010)

- **`lab-react.spec.ts`, 7 E2E de X1.** Cubren los cuatro cambios y los dos destinos del foco:
  - las notas y las misiones de proyecto, abiertas después del nivel y de «Clásicos y sistemas»;
  - «Repasar pendientes», con el foco en el botón y las notas abiertas;
  - el estado del filtro con la búsqueda después de un nivel y de «Clásicos y sistemas»;
  - «Otra pista» con la solución abierta;
  - «Restaurar inicio» con la vista previa, la solución y el caso propio abiertos;
  - «Cargarla y experimentar» con la vista previa y la solución abiertas;
  - la autoevaluación, con el foco en el botón y el razonamiento abierto.

  Entran en un commit en rojo antes del corte (FR-036). Corrieron contra el legacy de F7a y fallaron los 7 por la razón esperada.
- **`lab-explorer-focus.spec.ts`, 2 E2E.** El foco del tamaño y de «Restaurar paquete» en `go-106`, que sólo veía `quest-explorers-check`. Pasan contra el legacy y contra la página.
- **El Page Object** suma `panel(summary)` y `panelToggle(summary)`. Un `details` no tiene nombre accesible, así que su `summary` es el contrato (ADR 0008). El razonamiento de «Explicá» hoy no tiene clase.

## R15. Las specs de componente (FR-062 y SC-010)

- **El arnés ya está en `master`** desde #67 (TR-6): jsdom 30.1.2, `@testing-library/react` 16.3.3, `@testing-library/user-event` 14.6.7, `@testing-library/jest-dom` 7.0.1 y `@testing-library/dom` 10.4.2; el proyecto de Vitest se llama `dom` (entorno jsdom, `*.spec.tsx`) y el setup es `frontend/src/vitest.setup.ts`, con jest-dom y `cleanup`. T018 lo comprueba y no pide ningún permiso.
- **Fishery no hace falta:** las entradas de las specs se escriben a mano.
- **Las specs** (T023) cubren:
  - las regiones vivas que conservan su nodo (X2);
  - los escenarios de vista que salen de `lab-state-check`;
  - el diálogo en `<body>`;
  - el escape de los títulos, que antes veía `lab-bridge-check`.

  Reemplazan en jsdom lo que no existe: `HTMLDialogElement.prototype.showModal` y `close`.
- **No corrieron al planificar** (R16).

## R16. Lo que no se verificó

1. **Las specs de componente:** el arnés no estaba instalado al planificar (hoy está en `master`, #67). Se escribieron contra el código del prototipo. T024 las corre en verde, y si una falla por el arnés (no por el código), se corrige la spec, nunca el componente.
2. **Los diffs de F5 y F6:** se escribieron contra el código de sus planes. Si la versión integrada difiere, se aplica la misma intención y K revisa.
3. **La rama B de C4:** depende de lo que A4 deje en `lab.js`.
4. **La comprobación con lector de pantalla (X2):** la hace el usuario en la revisión del PR.
5. **El barrido de estilo no ve `:hover`, `:focus` ni las animaciones** (riesgo 6): las hojas se mueven sin editarse. Con React, `:hover` persiste después de un clic (TR-13), así que el barrido saca el puntero antes de capturar (R17).

## R17. Lo que fijó F7a al implementarse (enmienda del 2026-10-28)

**Las fuentes.** F7a está implementado hasta su unidad 3 en `impl-f7a` (fc88d450), sin la ronda de arreglos de T008-T009, que sólo toca specs. Su unidad 4 (`lab.js` usa las reglas, compone la ejecución y se retira `TallerRunner`: T013 a T015) no existe todavía, y se lee en `plan.md` §4. Las restricciones salen de `.coordinador/hallazgos-para-planes.md` (secciones «F7b» y «Transversal») y de las decisiones de la noche del 2026-10-28 (`.coordinador/clarify-decisiones.md`). Ningún archivo de F7a cambió con esta enmienda.

**Las interfaces que consume la página existen como el plan las usa.** Cada nombre que el plan importa de `entities/exercise` (29) y de `features/run-exercise` (6) está en sus índices de fc88d450, con la firma que usa el código del plan:

- **las reglas** (`entities/exercise/model/record-rules.ts`): `ensureRecord(progress, id)` (`:16-18`), `hintPatch(record)`, `predictionPatch(exercise, answer)`, `revealSolutionPatch()`, `loadSolutionPatch(exercise)`, `restoreStarterPatch(exercise)`, `selfAssessmentPatch(confidence, now)` y `HINT_LIMIT`;
- **los selectores** (`selectors.ts`): `draftOf(exercise, record)` (`:49-51`), `isSolved`, `isDueForReview`, `practicePointsOf`, `levelOf`, `normalizeCustomTest` e `isReflectionSolved(exercise, record)`; `liveHint(code, exercise)` (`live-hint.ts:3`); `reviewStateOf(exercise, record, running)` con su `ReviewState` de siete casos (`review-state.ts:7-14` y `:33-44`);
- **el almacén:** `labStore.changes` es un `StoreApi<{ revision: number }>` (`lab-store.ts:44`), y `syncAfterRun` acepta `formatXp` (`sync-after-run.ts`);
- **la feature** (`features/run-exercise/index.ts`): `createExerciseRunner` con sus nueve dependencias (`create-exercise-runner.ts:31-41`), `ExerciseRunner` con `state`, `run`, `cancel` y `abort` (`:43-48`), `RunState` (`run-state.ts:11`), `ProgramBuilder` (`transport.ts:42-46`), `createPlaygroundTransport` y `buildPlaygroundProgram` (`playground-transport.ts:11` y `:27`);
- **los selectores del mapa** (`pages/lab/model/map-selectors.ts`): `MapFilters`, `LevelFilter`, `LabRecords`, `isExtraChallenge`, `matchesMapFilters`, `todayChallenge` y `surprisePool`.

**Lo que cambia, entrada por entrada:**

| Entrada | Lo que fijó F7a | Qué cambia en F7b |
| --- | --- | --- |
| F7b-1 | 62 E2E: 20 de `lab-exercise`, 12 de `lab-explorers`, 10 de `lab-map`, 14 de `lab-run` (11 y los 3 del `for` de `:39`) y 6 de `lab-storage` (3 y los 3 del `for` de `:30`); `ledger impl-f7a:31` | Los 61 pasan a 62. Los totales se esperan como delta sobre T018 (TR-15): la base son 185 de F1, A2 y F7a, más los 18 de `project.spec.ts` de F4 y los de F5 y F6; U1 deja N + 2 y el corte N + 9 |
| F7b-2 | La feature llama a `ensureRecord` antes de `draftOf` (`create-exercise-runner.ts:146-147`), y el dibujo de `lab.js` lo hará con `recordFor` (`plan.md:4601` y `:4619`) | La página lo crea en `showExercise`, antes del dibujo, porque FR-017 prohíbe crearlo al dibujar. Todo camino a `ExerciseView` pasa por `showExercise` (`enterLab` y `openExercise`, que usan el mapa, «Sorprendeme», el desafío de hoy, «Siguiente» y «Anterior»), y con el bloqueo la página dibuja `CampaignLock`, que no llama a `draftOf`. `EMPTY_RECORD` es sólo el respaldo de tipo. Se suma una prueba de `showExercise` a `enter-lab.spec.ts` |
| F7b-3 | `reviewStateOf` devuelve el `stderr` crudo (`review-state.ts:42`); la feature guarda `TRANSPORT_FALLBACK` cuando el adaptador lanza sin mensaje (`create-exercise-runner.ts:24` y `:58-61`) | La vista conserva «No llegó una respuesta del compilador. Revisá la conexión y probá de nuevo.» para un `stderr` vacío, como ya decía el plan. Se suma una prueba a la spec de `CodePhase` con los dos textos |
| F7b-4 | Tres formas: `LabResultV1` (`lab-result.ts:6-17`), `RunOutcome['result']` (`run-outcome.ts:20-31`) y `StoredResult` (`selectors.ts:15`, interna) | La página sólo lee `LabResultV1`, `reviewStateOf` e `isReflectionSolved`. Si A4 entró antes, consume la forma unificada sin cambios; si no, consume las de F7a y el PR lo declara. T018 lo comprueba con un `grep` |
| F7b-5 y TR-7 | `qa/e2e/lib/lab-storage.ts` exporta `LAB_KEY`, `LAB_WRITE` y `SYNC_WRITES` (`ledger impl-f7a:37`); `lab-copy.ts`, `attemptsLine` | Las dos E2E nuevas no leen lo guardado. La regla queda en «Restricciones globales»: se importan, no se redefinen, igual que `blockWrites()` y `document-marker.ts` |
| F7b-6 | Los títulos de F7a dicen «quirk N» en fc88d450 (`lab-exercise.spec.ts:155` y `:327`, `lab-explorers.spec.ts:203`, `lab-map.spec.ts:151` y `:168`, `lab-run.spec.ts:285`); los corrige F7a en T016 (`ledger impl-f7a:19`) | Las cuatro specs nuevas de F7b citan «rareza N». Los E2E de F7a no se editan (FR-001) |
| F7b-7 y TR-3 | `register-systems.tsx` de F5 coincide con el plan (`impl-f5`, efaf39b2, `:42-52`); la unidad 4 de F6 no existe (`impl-f6`, b20028be); `boot-check` usa `REACT_VIEWS` | El diff de `boot-check` suma `'laboratorio'` a `REACT_VIEWS` y conserva el encabezado `LABORATORIO · RUST`. Los diffs de `legacy-views.ts`, `main.tsx` y `load-order-check.ts` se derivaron de nuevo sobre 431c9d90 (con las líneas de F4) y se comprobaron con `git apply --check`; los de F6 los vuelve a derivar T018 |
| F7b-9 | F6 mudó las reglas de `.quest-direct-lock` a `lab.css` (`impl-f6`, b20028be, `frontend/lab.css:1950-1967`) | T018 las cuenta y T027 comprueba que viajan con el `git mv` |
| F7b-10 y TR-13 | Las cuatro trampas del barrido | El kerning (R7) y el `<pre>` y el `textarea` (R7) ya estaban. El `details` cerrado se mitigaba a medias (sacaba seis propiedades de tamaño); ahora lo de adentro, salvo su `summary`, no se compara, como en las copias del barrido de F2b que corrigen F3 y F9. Y el barrido saca el puntero con `page.mouse.move(-1, -1)` antes de cada captura |
| TR-2 | Los stubs del rojo, como `const` tipados (`ledger impl-f7a:47`) | Las reglas de T020 y T023 dan la forma exacta |
| TR-4 | Cada entrada de `LEGACY_MODULES` suma un `import.meta` al dist | `importMeta` baja 3 respecto de T018, y `dynamicImports` sigue en 0 |
| TR-5 | La guarda de `useStore` llega con F5 o F6 | F7b no la toca; sus llamadas llevan selector |
| TR-6 | El proyecto `dom` y `frontend/src/vitest.setup.ts`, en `master` desde #67 | `jsdom` pasa a `dom`, y T018 deja de pedir permiso |
| TR-8 | `BOOT_SIZE_LIMIT` en 1 500 000 (#76) | El tope cambia; el subpresupuesto de +17 000, no |
| TR-14 | Los globals nuevos siguen la forma `Taller<Página>Page` | No aplica: FR-014 y SC-002 conservan `window.TallerLab` |
| TR-15 | Los conteos de la base cambian con cada port | Cada conteo es un delta sobre T018 |
| La unidad 4 de F7a | `lab.js` importa los selectores del mapa de `./src/pages/lab` (`plan.md:4559` y `:5044`) | T024 no reemplaza el índice del slice, porque rompería el build del legacy en U2 (y puede arrastrar los motores al paquete de `lab.js`); lo reemplaza T027, en el corte |
| La unidad 4 de F7a | `lab.js` tiene cuatro líneas con `createPlaygroundTransport` o `buildPlaygroundProgram` (`plan.md:5040-5075`) | El predicado de la rama de C4 mira sólo la llamada, `createPlaygroundTransport(` (R13) |

**Lo que no aplica a F7b,** con el motivo: TR-1 (F7b no usa nuqs, decisión 1 y F7b-8, y ninguna de sus E2E recarga después de una escritura de nuqs), TR-9 y TR-10 (F11a), TR-11 y TR-12 (F7b no llama a la API; si F11a entra antes, el doble de la API es un fixture automático y las E2E de F7b corren con la sesión simulada), TR-16 (el quickstart no cuenta `<script`) y TR-17 (`window.TallerLab` no se congela desde el plan original).

## Línea base de la implementación

T018, medida el 2026-12-23 sobre `master` f2c9f08 (con F5, F6, F7a y F9), con Node 22.24.0. Después del corte es una prueba de T027 sobre una copia descartable (T020 a T024 más las E2E de T019 y T026), no un commit.

| Qué | En la base | Después del corte |
| --- | --- | --- |
| `npm run lint` | 0 errores, 41 avisos (13 de los tres archivos) | 0 errores, 28 |
| E2E | N = 337 (62 de F7a) | 346 (N + 9) |
| `npm test` | 42 checks; 82 archivos y 1179 pruebas de Vitest | 40 checks; 96 archivos y 1241 pruebas |
| `lab-state-check` | 39 | 33 |
| `html.length` | 1 181 930 | 1 196 415 (+14 485) |
| `importMeta` y `dynamicImports` | 22 y 0 | 19 y 0 |
| Aporte al paquete | vistas legacy del laboratorio: 66 779 bytes | `pages/lab` 82 703 y el adaptador 1 985 (+17 909) |

**Predicados.**

- Rama A de C4: `lab.js` tiene una llamada a `createPlaygroundTransport(`. A4 no entró y T025 no se hace.
- `RunOutcome.result` todavía no es `LabResultV1`: la página consume las formas de F7a y el PR lo declara.
- El arnés de componentes está, la guarda de `useStore` también, `lab.css` tiene 5 reglas `.quest-direct-lock` y `BOOT_SIZE_LIMIT` es 1 500 000.
- F5 y F6 dejaron nueve métodos en `TallerSystems`, `campaign-bridges.ts` y siete en `TallerCampaign`. `REACT_VIEWS` tiene `recorrido`, `atlas`, `proyecto`, `sistemas` y `campana`.

**Lo que difiere de los diffs de T027 de este plan.**

- `main.tsx` y `legacy-views.ts` traen las hojas y los adaptadores de F5, F6 y F9. Cambian las mismas líneas del laboratorio.
- `register-lab.tsx` necesita desactivar `@eslint-react/dom-no-flush-sync` en la línea de `flushSync`, con su motivo (la regla llegó con #102).
- `load-order-check.ts`: `LAB_STYLES` pasa a `pages/lab/ui/lab.css` (F9 sumó la restricción `route.css` antes de `lab.css`).
- `lab-state-check.ts`: el diff del plan no se aplica sobre el F7a integrado. Salen los mismos 6 escenarios.
- `boot-check.ts`: `register-lab.tsx` se suma a la evaluación con `bundleApp` que ya usa el adaptador de campaña, y el escenario de siete métodos pasa a cuatro.
- `qa/lib/sources.ts` pierde `runSourceGroup` y `bundleSourceGroup`, sin lectores. `register-campaign.spec.tsx` pierde la prueba de `returnURL`.
- Los `grep` de quickstart-f7b.md §2 todavía nombran lo retirado en `qa/AGENTS.md` (T029), en `qa/fixtures/shared/import-cases.json` (`parseSaved (frontend/lab.js)`) y en el título del `describe` de `MissionContext.spec.tsx`.

**F3 (Biblioteca, #113), todavía sin integrar,** cambia `app.js`, `legacy-views.ts`, `main.tsx`, `boot-check.ts`, `load-order-check.ts`, `app-adapters.ts`, `legacy-sources.ts` y `sources.ts`. Si entra antes, el corte necesita `'biblioteca'` junto a `'laboratorio'` en `REACT_VIEWS`, e importar `runModuleEntry` y no `runSourceGroup` en `legacy-sources.ts`. Probado sobre la rama de F3 de esa fecha: 40 checks, 26 avisos y 383 E2E en verde.

## Las consultas a Context7

Se usó el segundo servidor (`mcp__44441c24-…`), porque el primero agotó la cuota del mes.

| Librería | Versión (lockfile o plan) | Tema | Conclusión | ¿Cambió el plan? |
| --- | --- | --- | --- | --- |
| `@codemirror/view` (`/codemirror/view`) | 6.43.13 | `EditorView` con `parent`, `updateListener`, `destroy` | `parent` agrega el DOM al final del contenedor; `updateListener` da `docChanged` y las transacciones | Sí: el hook crea el editor sobre un `div` sin hijos (R4) |
| `@codemirror/state` (`/codemirror/state`) | 6.7.6 | `Annotation.define`, `transaction.annotation` y `userEvent` | Una anotación propia marca la transacción de `replaceText` | Sí: `replaceText` no llama a `onChange` (R4) |
| React (`/websites/react_dev_reference`) | 19.2.8 | `createPortal`, `flushSync`, la limpieza de un ref callback y `useEffectEvent` | El portal conserva el árbol de eventos de React; `flushSync` deja el DOM al día antes de mover el foco; `useEffectEvent` lee el último valor sin re-sincronizar el efecto | Sí: el diálogo (R8), el foco (R6) y los callbacks del editor (R4) |
| Zustand (`/pmndrs/zustand`) | 5.0.15 | `useStore(storeApi, selector)` con un store de `zustand/vanilla` | Un selector chico por suscripción | No: la página se suscribe a las revisiones y al estado del runner |
| Vitest (`/vitest-dev/vitest`) | 5.0.3 | `test.projects` en línea, `vi.mock` con `importOriginal` y `vi.hoisted` | Los proyectos en línea heredan la raíz; `vi.hoisted` comparte variables con la fábrica | No: las specs de modelo mockean los motores así |
| Testing Library (`/testing-library/react-testing-library` y `/testing-library/user-event`) | 16.3.3 y 14.6.7 (lockfile, #67) | `render`, `screen.getByRole` con nombre, `userEvent.setup`, `click`, `type` y `selectOptions` | Consultas por rol y nombre accesible | No |
| jsdom (`/jsdom/jsdom`) | 30.1.2 (lockfile, #67) | `HTMLDialogElement.showModal` | La documentación no lo cubre | Sí: la spec reemplaza `showModal` y `close` (R8) |
| Playwright (`/microsoft/playwright`) | 1.63.0 | `toHaveAttribute` de un atributo booleano, `toBeFocused` y `page.clock` | `toHaveAttribute('open', '')` exige que el atributo exista | No |
| Vite (`/vitejs/vite`) | 8.3.2 | El orden de las hojas importadas desde JavaScript | Con un solo documento, el CSS sigue el orden de los imports | No: las líneas de `main.tsx` cambian en su lugar (R9) |
| nuqs (`/47ng/nuqs`) | 2.10.2 (plan de F5) | `useQueryStates`, el orden de las claves y `null` | Escribe sólo sus claves y conserva las ajenas | Sí: la página no lo usa (R3) |
| fishery | 2.4.0 (plan de F6) | — | No aplica: no hay fábricas | No |
| React Hook Form | — | — | No aplica: la página no tiene formularios con validación | No |
| Playwright (`/microsoft/playwright`), 2026-10-28 | 1.63.0 | `mouse.move(x, y)` y los efectos de `:hover` antes de capturar | `move` despacha `mousemove`; la guía de capturas recomienda llevar el puntero a `(-1, -1)` para que ningún `:hover` cambie lo capturado | Sí: el barrido usa `(-1, -1)`, fuera de la página, en lugar del `(0, 0)` de TR-13, que puede caer sobre la barra superior (R17) |
| React (`/websites/react_dev_reference`), 2026-10-28 | 19.2.8, con `@types/react` 19.3.0 | El tipo `FunctionComponent<Props>` de los stubs | La referencia de React no documenta los tipos de TypeScript; el tipo es de `@types/react` 19.3.0 (lockfile) y ya lo usan los stubs de F11a (`impl-f11a`, T017-T018) | Sí: la forma de los stubs de T023 (TR-2) |

## Resultados de las comparaciones únicas (T028)

Medidas el 2026-12-23 entre `master` e62b96e (el legacy) y el corte e53f92e, con Node 22.24.0.

| Comparación | Resultado |
| --- | --- |
| DOM, 39 estados a 1200 px | 0 diferencias |
| Escrituras, 22 secuencias y 51 escrituras (SC-003) | 0 diferencias, byte a byte |
| Exportación de las 3 fixtures congeladas (SC-012) | 0 escrituras y la misma exportación |
| Trazas de los exploradores, 274 ejercicios y 720 pasos | 0 diferencias |
| Estilo computado, 468 capturas | 0 diferencias |

La base comparada consigo misma también da 0 en las cinco. Dos estados extra, después de autoevaluarse con y sin explicación, dan 0 en el DOM (2) y en el estilo (24 capturas). Los cambios de X1 no aparecen en estos estados: los fijan los E2E de `lab-react.spec.ts`. El barrido no ve `:hover`, `:focus` ni las animaciones.

Para comparar dos builds legacy, el script necesita normalizar los dos lados; si no, los nodos del editor de respaldo (D2) aparecen como diferencia.

**Control negativo (§3.3).** Con el texto de `.topic-fraction` partido en tres nodos, el DOM da 0 y el estilo del mapa a 1200 px, 784 diferencias.

**Mutaciones (tarea 3.2, paso 5).** Las cinco se detectan: `reset` sin `abort` (`lab-state-check`), el motor importado en `lab-api.ts` (`lab-state-check` y `seams-guard-check`), el global congelado (`boot-check`, un escenario y no dos), `replaceText` sin anotación (dos E2E) y el `select` sin foco (un E2E). Vitest no detecta ninguna.

**Peso.** `html.length` pasa de 1 184 788 a 1 199 269 (+14 481, tope +17 000), `importMeta` de 23 a 20 y `dynamicImports` sigue en 0. Las vistas legacy aportaban 66 782 bytes al paquete; `pages/lab` aporta 82 711 y el adaptador, 1 985.

**React Doctor 0.9.14** sobre los archivos cambiados: 0 errores y 2 avisos, falsos positivos (`#campana` es una ruta por hash y el documento único no admite un import dinámico).
