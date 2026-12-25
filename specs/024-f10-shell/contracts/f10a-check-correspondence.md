# Contrato F10a · La correspondencia de `boot-check`, `app-shell-check` y `load-order-check`

**Para qué sirve.** F10b retira los tres checks y sus arneses (FR-052). Antes, F10a deja escrito dónde queda cubierto cada escenario, o por qué se descarta (SC-007). F10b copia la tabla en la descripción de su PR.

**Contra qué está reconciliada.** La base del commit `30bcd1f` (2026-12-25), que ya trae A3, A4, D1c, F11b, F11d y F13. Las filas son los 45 escenarios de `boot-check`, los 20 de `app-shell-check` y las 33 restricciones de `load-order-check`.

## Cómo leerla

Cada cita dice de dónde sale la cobertura:

- **E2E:** existe hoy en `qa/e2e/specs/`.
- **E2E F10a:** la suma esta feature, con el nombre de plan.md, §3. Se comprueba al unir.
- **Vitest:** existe hoy en `frontend/src/`.
- **Check:** un check de `qa/` que sigue en `npm test` después de F10b.
- **F10b:** todavía no existe. El nombre es el que fija `contracts/f10b-shell-router.md`, §7, y lo verifica F10b.
- **Descartado:** el motivo vale después de F10b.
- **Sin cobertura:** nada lo afirma hoy ni está planeado.

Un nombre con «…» o con un valor expandido corresponde a una prueba parametrizada. La columna «Falta» remite a la lista de la sección 4: una fila con `G` no se puede dar por cubierta hasta que exista esa prueba.

## Resumen

Cada fila se cuenta una vez, por su primera cita.

| Check | Filas | E2E | E2E F10a | Vitest | Check | F10b | Descartado | Sin cobertura | Con hueco (G) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `boot-check` | 45 | 26 | 4 | 8 | 0 | 2 | 4 | 1 | 5 |
| `app-shell-check` | 20 | 8 | 3 | 2 | 5 | 1 | 0 | 1 | 5 |
| `load-order-check` | 33 | 3 | 0 | 1 | 0 | 6 | 23 | 0 | 2 |
| **Total** | 98 | 37 | 7 | 11 | 5 | 9 | 27 | 2 | 12 |

## 1. `qa/boot-check.ts`

En cada fallo del contenido el check pide además el foco en «Reintentar» y el toast vacío. El foco lo fija E2E `content-gate.spec.ts` «leaves the focus on «Reintentar» and Enter operates it» (la vista es la misma para todos los fallos); el toast no puede tener avisos porque los almacenes no llegan a abrirse.

| # | Escenario | Cobertura después de F10b | Falta | Nota |
| --- | --- | --- | --- | --- |
| B1 | arranque: main.tsx se evalúa sin excepciones y #main queda con contenido | E2E `views.spec.ts` «#recorrido opens from an empty browser» | — | El fixture automático `pageIssues` falla ante cualquier error de consola. |
| B2 | adaptadores: cada window.Taller* real publica los métodos que consume app.js | **Descartado:** F10b retira los `window.Taller*`; el contrato de cada página son sus props (`tsc`) y SC-003 busca `window.Taller` con 0 resultados. | — | — |
| B3 | TallerCampaign publishes exactly the three methods that app.js uses | **Descartado:** F10b retira `window.TallerCampaign`. El escenario sólo compara los nombres de los métodos. | — | — |
| B4 | navegación: cada vista se renderiza por hash sin lanzar | E2E `views.spec.ts` «the menu moves through the seven hash links without replacing the document»; E2E `views.spec.ts` «#… opens from an empty browser»; E2E `lab-run.spec.ts` «leaving the lab cancels the run and saves no result» | — | La tercera sale del laboratorio y vuelve por hash, en el mismo documento. |
| B5 | resetting everything resets each store, leaves a blank route and keeps the v1 keys | E2E `method-reset.spec.ts` «deletes the progress and its backups, leaves only the blank route in the account space and returns to Rust»; E2E `progress-sync.spec.ts` ««Borrar todo» clears the account space and leaves the v1 keys of the browser (FR-074)»; Vitest `app/progress-backup/app-progress-backup.spec.ts` «resets the stores and then the session: simulations first, the timer last» | — | — |
| B6 | resetting everything makes the three requests before the first local reset | E2E `method-reset-server.spec.ts` «confirms the password, reads the epoch, resets with it and only then deletes this browser»; Vitest `features/progress-backup/model/progress-backup-edges.spec.ts` «asks the server before touching any area and then resets locally» | — | — |
| B7 | compatibilidad: arrancar con el progreso de master no escribe, no respalda ni avisa | E2E `startup-storage.spec.ts` «writes nothing, makes no backup and shows no notice in the eight views» | — | — |
| B8 | D1c: con el progreso de master en las claves v1, arrancar no las toca ni escribe el espacio de la cuenta | E2E `progress-sync.spec.ts` «a boot with the frozen v1 keys writes nothing to them nor to the space (FR-072)»; Vitest `features/progress-sync/model/create-progress-sync.spec.ts` «reads the photo and reports synced, writing nothing for a new account (FR-072)» | — | La segunda fija que el arranque lee la foto una sola vez. |
| B9 | compatibilidad: lo que escribe esta versión se relee sin respaldos ni avisos | E2E F10a `boot-order.spec.ts` «what this version writes is read again without backups or notices» | — | — |
| B10 | integridad: una copia de campaña ilegible sobrevive al arranque y a la navegación | E2E F10a `boot-order.spec.ts` «an unreadable campaign copy survives the start and the navigation» | — | — |
| B11 | integridad: con la clave de campaña ausente, arrancar y navegar no la crean | E2E F10a `boot-order.spec.ts` «an absent campaign key is not created by the start nor by the navigation» | — | — |
| B12 | importación: qa/fixtures/progress-master-2a278ad-export.json va entera a la cuenta, sin omisiones de los adaptadores reales | E2E `method-files.spec.ts` «combines the frozen export of master2a278ad into an empty browser»; Check `qa/import-cases-check.ts` «sin pérdida» | — | El toast exacto de la E2E excluye el «Se omitieron datos…» de los adaptadores reales; `import-cases-check` (queda en `npm test`; F10b le cambia el cargador) fija el normalizado sin pérdida. |
| B13 | importación: qa/fixtures/progress-d0e1b49-export.json va entera a la cuenta, sin omisiones de los adaptadores reales | E2E `method-files.spec.ts` «combines the frozen export of d0e1b49 into an empty browser»; Check `qa/import-cases-check.ts` «sin pérdida» | — | El toast exacto de la E2E excluye el «Se omitieron datos…» de los adaptadores reales; `import-cases-check` (queda en `npm test`; F10b le cambia el cargador) fija el normalizado sin pérdida. |
| B14 | each legacy source evaluated alone neither throws nor touches the storage | **Descartado:** Después de F10b no quedan fuentes legacy. La intención (importar no toca el almacenamiento) la siguen fijando las dos specs de la derecha.; Vitest `app/singletons-import.spec.ts` «does not touch localStorage or read window»; F10b `app/boot/boot-modules.spec.tsx` «evaluating the boot modules touches no storage, adds no listener and starts no timer» | — | — |
| B15 | main.tsx without its call evaluates quietly and leaves #main empty | F10b `app/boot/boot-modules.spec.tsx` «evaluating the boot modules touches no storage, adds no listener and starts no timer» | — | Los «2 accesos» y «5 oyentes» del check son de las etapas previas al shell, no de evaluar módulos. |
| B16 | startApp initializes in order and draws the first view | E2E F10a `boot-order.spec.ts` «opens the lab, the route, the campaign and Sistemas, in that order»; F10b `app/boot/shell-stage.spec.ts` «the shell stage opens the stores in the order of startApp» | — | Dibujar antes de inicializar un motor lanza: lo ven `views.spec.ts` y `engine-init-order.spec.ts`. Ver la duda sobre la sonda. |
| B17 | startApp hands the campaign engine both catalogs and the lab evidence | E2E `campaign.spec.ts` «the progress of master with its saved language opens Go»; E2E `startup-storage.spec.ts` «campaign: the answer to a checkpoint, with the missions of world 1 resolved»; Check `qa/campaign-check.ts` «init with the lab state derives its evidence in memory, so the first sync reports only new XP» | G3 | Cubre los catálogos y el motor, no que el arranque le pase la evidencia a `init`. |
| B18 | a second startApp call fails | F10b `app/boot/shell-stage.spec.ts` «the shell stage runs once» | — | — |
| B19 | startApp registers no interval | Vitest `pages/route/model/focus-timer.spec.ts` «rests at the chosen duration without any timer» | G8 | Sólo cubre el temporizador de foco, no el arranque entero. |
| B20 | a route that throws while drawing is reported in Spanish and the shell keeps navigating | **Sin cobertura:** Ninguna prueba provoca un dibujo que lanza en el shell. La spec del adaptador de campaña sólo mira el mensaje y sale con `app/legacy/`; la `start-taller.spec.tsx` del plan de F10b sólo mira la consola. | G1 | — |
| B21 | content that no view can read leaves an error in #main that offers to reload | E2E `content-api.spec.ts` «that no longer opens the views is dropped, and «Recargar» asks for the content again»; Vitest `app/boot/boot-failure.spec.ts` «forgets the copy before it says it could not open and offers to reload» | — | — |
| B22 | the gate publishes before any view or catalog exists | Vitest `app/boot/content-gate.spec.ts` «publishes everything at once, clears the view and announces it once»; F10b `app/boot/boot-stages.spec.tsx` «the stages run as tokens, session, content and shell» | — | El «antes» queda dado por el orden de las etapas (ver G2). |
| B23 | the happy path never shows the loading state and asks for the content once | Vitest `app/boot/content-gate.spec.ts` «never shows the loading state when the content arrives fast»; E2E `content-gate.spec.ts` «… opens with the 17 portions and reloads with the session alone» | — | — |
| B24 | the session is asked once, before the content | E2E `session-stage.spec.ts` «asks for the session once, before the content» | — | — |
| B25 | a failed content request (network) leaves the views unevaluated and offers a retry | E2E `content-gate.spec.ts` «shows the error and leaves the progress untouched when a portion does not arrive» | — | — |
| B26 | a failed content request (404) leaves the views unevaluated and offers a retry | E2E `content-gate.spec.ts` «shows the error and leaves the progress untouched when a portion answers 404» | — | — |
| B27 | a failed content request (500) leaves the views unevaluated and offers a retry | E2E `content-gate.spec.ts` «shows the error and leaves the progress untouched when a portion answers 500» | — | — |
| B28 | a failed content request (timeout) leaves the views unevaluated and offers a retry | Vitest `app/boot/boot-wiring.spec.ts` «says it is loading at 400 ms and gives up at the 20 s of the whole attempt»; Vitest `app/boot/content-gate.spec.ts` «aborts a hanging request at the cap, fails with timeout and publishes nothing»; E2E `content-gate.spec.ts` «shows the error when the session outlasts the 20 s cap» | — | La E2E cuelga la sesión; la porción colgada la cubren las dos de Vitest. |
| B29 | a failed content request (body) leaves the views unevaluated and offers a retry | E2E `content-gate.spec.ts` «shows the error and leaves the progress untouched when the body of a portion is not JSON» | — | — |
| B30 | a failed content request (missing portion) leaves the views unevaluated and offers a retry | E2E `content-gate.spec.ts` «shows the error and leaves the progress untouched when a portion answers 404» | — | — |
| B31 | a failed content request (malformed portion) leaves the views unevaluated and offers a retry | E2E `content-gate.spec.ts` «shows the error and leaves the progress untouched when a portion has another shape» | — | — |
| B32 | only the resource that is not there fails when one portion is missing | **Descartado:** Prueba el servidor falso de `qa/lib/content-server.ts`, no el taller: ninguna línea de producción puede romperlo. | — | — |
| B33 | a retry that succeeds starts the views without a second boot | E2E `content-gate.spec.ts` «recovers the start on the second session without reloading the page» | — | — |
| B34 | two consecutive clicks on retry make a single request | Vitest `app/boot/content-gate.spec.ts` «retries with the loading state at once, ignores a second click and resumes the boot» | — | — |
| B35 | without a copy, when the session does not answer, the error is shown and the progress is untouched | E2E `content-gate.spec.ts` «shows the error and leaves the progress untouched when the session request is aborted» | — | — |
| B36 | without a copy, when the session outlasts the budget, the error is shown and the progress is untouched | E2E `content-gate.spec.ts` «shows the error when the session outlasts the 20 s cap» | — | — |
| B37 | without a copy, when nothing was imported, the error is shown and the progress is untouched | Vitest `shared/api/content/api-content-source.spec.ts` «without the server (nothing was imported) and without a copy fails with status»; Vitest `shared/api/content/api-content-source.spec.ts` «asks no portion while the session has no content (contentVersion: null)» | — | El progreso intacto sale de la estructura: sin contenido `runBoot` no pasa de la compuerta. |
| B38 | without a copy, when a 503 whose Retry-After does not fit, the error is shown and the progress is untouched | Vitest `shared/api/content/api-content-source.spec.ts` «without the server (a 503 does not fit) and without a copy fails with status»; Vitest `shared/api/content/api-content-source.spec.ts` «fails at once with status when the Retry-After does not fit, like the 60 s of content_not_imported» | — | — |
| B39 | without a copy, when a 429 whose Retry-After does not fit, the error is shown and the progress is untouched | E2E `session-stage.spec.ts` «with a 429 whose Retry-After does not fit, shows the error at once» | G10 | La E2E y el modo de Vitest contestan el 429 en la sesión; el check, en una porción. |
| B40 | without a copy, when a version that keeps moving, the error is shown and the progress is untouched | Vitest `shared/api/content/api-content-source.spec.ts` «gives up after three rounds of a moving version: version, or the copy»; Vitest `app/boot/content-gate.spec.ts` «fails with version and publishes nothing when the source answers another version» | — | — |
| B41 | without a copy, when a 403, the error is shown and the progress is untouched | E2E `content-api.spec.ts` «a 403 shows the access error and does not use the copy»; Vitest `shared/api/content/api-content-source.spec.ts` «fails with access on a 403 and never uses the copy» | — | La E2E parte de una copia guardada, que no se usa. |
| B42 | user: null asks for no portion and waits for the sign-in | E2E `content-api.spec.ts` «asks for no portion until the sign-in, and then starts without reloading»; E2E `session-stage.spec.ts` «shows the access with the shell inert, evaluates no legacy source and asks for no content»; Vitest `app/boot/store-session.spec.ts` «publishes the session and forgets the account that the server no longer knows here» | G9 | Falta que nada más del almacenamiento se toque. |
| B43 | a Content-Version that moves asks for the session again and publishes one version | E2E `content-api.spec.ts` «an import in the middle of the start repeats the session and publishes one version»; Vitest `shared/api/content/api-content-source.spec.ts` «repeats the session and the round when a Content-Version differs, and publishes one version» | — | — |
| B44 | a 429 with a Retry-After that fits repeats only that request | E2E `content-api.spec.ts` «a 429 with a Retry-After that fits waits and repeats only that request» | — | — |
| B45 | a 401 in a portion asks for the sign-in and shows no error meanwhile | E2E `content-api.spec.ts` «a 401 in a portion asks for the sign-in and repeats the round without reloading»; Vitest `shared/api/content/api-content-source.spec.ts` «asks for the access once on a 401, then repeats the session and the round» | — | La lectura no falla, así que no hay error que mostrar. |

## 2. `qa/app-shell-check.ts`

| # | Escenario | Cobertura después de F10b | Falta | Nota |
| --- | --- | --- | --- | --- |
| S1 | a) exportar: Blob JSON con el recorrido en la raíz y los adaptadores | E2E `method-files.spec.ts` «from the sidebar on the route view downloads the same bytes»; Vitest `features/progress-backup/model/create-progress-backup.spec.ts` «writes the route at the root, then the sections, then the export instant» | G4 | Contenido y orden de claves, cubiertos; el tipo `application/json` del Blob, no. |
| S2 | a) exportar: descarga taller-progreso-AAAA-MM-DD.json y avisa | E2E `method-files.spec.ts` «from the sidebar on the route view downloads the same bytes»; E2E F10a `shell-sidebar.spec.ts` ««Exportar mi progreso» downloads the copy of today from every view and announces it» | G4 | Nombre y aviso, cubiertos; que el enlace se quite y la URL se libere al segundo, no. |
| S3 | f) cargar no escribe taller-learning-v1, ni siquiera con datos que se descartan | Check `qa/versioned-storage-check.ts` «discards: loaded with dropped, lossy and the original text backed up»; Check `qa/versioned-storage-check.ts` «missing key: empty, blank state, writable and no writes» | — | — |
| S4 | f) con descartes: respaldo con el texto original, aviso y estado podado en memoria | Vitest `entities/guide/model/route-store.spec.ts` «warns about the data it dropped and keeps a backup»; Vitest `entities/guide/model/parse-route-progress.spec.ts` «keeps known ids and counts the unknown ones as dropped»; Check `qa/versioned-storage-check.ts` «describeLoadResult: all variants, with and without a copy» | G6 | Falta la nota que no es texto, el sexto descarte del ejemplo. |
| S5 | f) la primera acción del alumno guarda el estado podado y conserva el respaldo | **Sin cobertura:** Ninguna prueba guarda después de una carga con descartes. | G5 | — |
| S6 | f) un respaldo previo no se pisa al cargar datos con descartes | Check `qa/versioned-storage-check.ts` «a second, different degraded text goes to the next slot and does not overwrite the first» | — | — |
| S7 | f) JSON ilegible: respaldo, aviso y la clave queda intacta | Check `qa/versioned-storage-check.ts` «invalid JSON: unreadable, blank state and the original text goes to the backup»; E2E F10a `boot-order.spec.ts` «four unreadable copies give one toast in the order route, campaign, Sistemas and lab» | — | — |
| S8 | f) una copia de otra forma o versión avisa y arranca con valores por defecto | Check `qa/versioned-storage-check.ts` «unknown version: unreadable with the original text backed up»; Vitest `entities/guide/model/parse-route-progress.spec.ts` «rejects a version other than 1 and anything that is not an object» | — | — |
| S9 | f) con el almacenamiento bloqueado: aviso de no disponible y la app funciona | E2E `startup-storage.spec.ts` «starts and shows the notice and the footer of today» | — | — |
| S10 | avisos: los de campaña y laboratorio se muestran juntos en un único toast | E2E F10a `boot-order.spec.ts` «four unreadable copies give one toast in the order route, campaign, Sistemas and lab»; F10b `app/boot/shell-stage.spec.ts` «joins the load notices in the order route, campaign, Sistemas and lab» | — | — |
| S11 | avisos: recorrido, campaña, Sistemas y laboratorio se acumulan sin perder ninguno | E2E F10a `boot-order.spec.ts` «four unreadable copies give one toast in the order route, campaign, Sistemas and lab»; F10b `app/boot/shell-stage.spec.ts` «joins the load notices in the order route, campaign, Sistemas and lab» | — | — |
| S12 | almacén: un guardado de otro consumidor actualiza el pie | E2E `library.spec.ts` «(h) with a storage that reads and does not write, the star changes in memory and the footer warns»; F10b `app/shell/Sidebar.spec.tsx` «the footer reads storageAvailable after every revision» | — | — |
| S13 | almacén: quitar un favorito y vaciar una nota se conservan al recargar | E2E `library.spec.ts` «(g) a favorite removed in the library stays removed after another part saves and a reload»; E2E `method-journal.spec.ts` «writes once per keystroke, updates the status and the prompt, and keeps the note after reloading» | G7 | El favorito, cubierto; ninguna prueba vacía una nota y recarga. |
| S14 | almacén: un cambio de otra pestaña se fusiona y gana el idioma y los minutos de esta | Vitest `entities/guide/model/route-store.spec.ts` «keeps the local language and minutes, adds what the other tab saved and notifies once» | — | — |
| S15 | almacén: sin ranuras libres y con la clave ilegible, guardar no escribe y la etiqueta avisa | Check `qa/versioned-storage-check.ts` «with the five slots taken by other texts there is no copy and writing is impossible»; Check `qa/versioned-storage-check.ts` «unreadable text from another tab with no room for the copy: does not write and blocks the next ones»; F10b `app/shell/Sidebar.spec.tsx` «the footer reads storageAvailable after every revision» | — | — |
| S16 | accesibilidad: aria-pressed marca el idioma activo y aria-current la vista activa | E2E `url-contract.spec.ts` «from #… (the language switch writes the query)»; E2E `views.spec.ts` «#… opens from an empty browser» | — | — |
| S17 | shell: al cargar se inicializan campaña y Sistemas y se sincroniza la barra lateral | E2E `route-steps.spec.ts` «an empty browser shows the first step, the counters and only the first module open»; E2E F10a `boot-order.spec.ts` «opens the lab, the route, the campaign and Sistemas, in that order»; E2E F10a `shell-sidebar.spec.ts` «marking the first step updates the route progress without reloading» | — | — |
| S18 | a write of the route from a page updates the footer, the sidebar and the language | E2E `route-steps.spec.ts` «checking the first step updates the counters, the card and the sidebar with one write»; E2E `method-reset.spec.ts` «deletes the progress and its backups, leaves only the blank route in the account space and returns to Rust»; F10b `app/shell/Sidebar.spec.tsx` «the footer reads storageAvailable after every revision» | — | — |
| S19 | startApp calls the adapters in order and then renders | E2E F10a `boot-order.spec.ts` «opens the lab, the route, the campaign and Sistemas, in that order»; F10b `app/boot/shell-stage.spec.ts` «the shell stage opens the stores in the order of startApp» | — | — |
| S20 | a second startApp call fails and adds no timer or listener | F10b `app/boot/shell-stage.spec.ts` «the shell stage runs once» | — | La segunda llamada rechaza antes de correr ningún paso. |

## 3. `qa/load-order-check.ts`

No tiene escenarios con nombre: comprueba restricciones.

| # | Escenario | Cobertura después de F10b | Falta | Nota |
| --- | --- | --- | --- | --- |
| L1 | etapas: `tokenStage` antes que `sessionStage` | E2E `session-stage.spec.ts` «leaves the address bar and the history before app.js runs»; F10b `app/boot/boot-stages.spec.tsx` «the stages run as tokens, session, content and shell» | — | — |
| L2 | etapas: `sessionStage` antes que `contentGate` | E2E `content-api.spec.ts` «asks for no portion until the sign-in, and then starts without reloading»; F10b `app/boot/boot-stages.spec.tsx` «the stages run as tokens, session, content and shell» | — | — |
| L3 | etapas: `contentGate` antes que `progressStage` | E2E `progress-sync.spec.ts` «what another device did is there from the first view»; F10b `app/boot/boot-stages.spec.tsx` «the stages run as tokens, session, content and shell» | G2 | El nombre fijado para F10b no menciona `progressStage`. |
| L4 | etapas: `progressStage` antes que `legacyViews` | Vitest `features/progress-sync/model/create-progress-sync.spec.ts` «writes the photo rows into the stores before the views open them»; E2E `progress-sync.spec.ts` «a boot with the frozen v1 keys writes nothing to them nor to the space (FR-072)»; F10b `app/boot/boot-stages.spec.tsx` «the stages run as tokens, session, content and shell» | G2 | El nombre fijado para F10b no menciona `progressStage`. |
| L5 | `startApp()` se llama una vez, después del último `import()` | F10b `app/boot/shell-stage.spec.ts` «the shell stage runs once»; **Descartado:** La forma (una llamada textual) desaparece: no queda `startApp` (SC-003). | — | — |
| L6 | ningún import duplicado en la cadena | **Descartado:** No queda cadena; un import estático duplicado no cambia el orden de evaluación. | — | — |
| L7 | `frontend/app.js` es el último import | **Descartado:** F10b retira `app.js` y la cadena. | — | — |
| L8 | `styles.css` es la primera hoja | F10b `app/main-entry.spec.ts` «main.tsx imports styles.css first and the sheets in the order of the base» | — | La lista del plan de F10b tiene que actualizarse (ver dudas). |
| L9 | hojas: `styles.css` antes que `route.css` | F10b `app/main-entry.spec.ts` «main.tsx imports styles.css first and the sheets in the order of the base» | — | La spec fija el orden completo de la base. |
| L10 | hojas: `route.css` antes que `lab.css` | F10b `app/main-entry.spec.ts` «main.tsx imports styles.css first and the sheets in the order of the base» | — | La spec fija el orden completo de la base. |
| L11 | hojas: `styles.css` antes que `method.css` | F10b `app/main-entry.spec.ts` «main.tsx imports styles.css first and the sheets in the order of the base» | — | La spec fija el orden completo de la base. |
| L12 | hojas: `method.css` antes que `lab.css` | F10b `app/main-entry.spec.ts` «main.tsx imports styles.css first and the sheets in the order of the base» | — | La spec fija el orden completo de la base. |
| L13 | `register-catalogs` antes que `register-lab` | **Descartado:** F10b retira los globals de catálogos (F10-Q3); `lab-api` recibe los ejercicios del módulo de contenido, después de la compuerta. | — | — |
| L14 | `register-systems-lowlevel` antes que `register-lab` | **Descartado:** F10b retira los globals de catálogos (F10-Q3); `lab-api` recibe los ejercicios del módulo de contenido, después de la compuerta. | — | — |
| L15 | `register-systems-infra` antes que `register-lab` | **Descartado:** F10b retira los globals de catálogos (F10-Q3); `lab-api` recibe los ejercicios del módulo de contenido, después de la compuerta. | — | — |
| L16 | `register-systems-play` antes que `register-lab` | **Descartado:** F10b retira los globals de catálogos (F10-Q3); `lab-api` recibe los ejercicios del módulo de contenido, después de la compuerta. | — | — |
| L17 | `register-systems-pc` antes que `register-lab` | **Descartado:** F10b retira los globals de catálogos (F10-Q3); `lab-api` recibe los ejercicios del módulo de contenido, después de la compuerta. | — | — |
| L18 | `register-systems-lowlevel` antes que `app.js` | **Descartado:** Igual: los talleres llegan por el módulo de contenido, no por `window`. | — | — |
| L19 | `register-systems-infra` antes que `app.js` | **Descartado:** Igual: los talleres llegan por el módulo de contenido, no por `window`. | — | — |
| L20 | `register-systems-play` antes que `app.js` | **Descartado:** Igual: los talleres llegan por el módulo de contenido, no por `window`. | — | — |
| L21 | `register-systems-pc` antes que `app.js` | **Descartado:** Igual: los talleres llegan por el módulo de contenido, no por `window`. | — | — |
| L22 | `register-campaign-engine` antes que `register-campaign` | **Descartado:** F10b importa el motor por su índice; no queda captura de `window` al evaluar. Usarlo sin inicializar sigue lanzando.; Vitest `app/engine-init-order.spec.ts` «refuses %s» | — | — |
| L23 | `register-systems-engine` antes que `register-systems` | **Descartado:** F10b importa el motor por su índice; no queda captura de `window` al evaluar. Usarlo sin inicializar sigue lanzando.; Vitest `app/engine-init-order.spec.ts` «refuses %s» | — | — |
| L24 | `register-lab` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L25 | `register-campaign` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L26 | `register-campaign-engine` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L27 | `register-systems` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L28 | `register-catalogs` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L29 | `register-route` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L30 | `register-atlas` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L31 | `register-library` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L32 | `register-project-page` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |
| L33 | `register-method-page` antes que `app.js` | **Descartado:** F10b retira `app.js` y los adaptadores: la dependencia pasa a ser un import que resuelve `tsc`. | — | — |

## 4. Lo que no tiene cobertura

Las pruebas que faltan, en orden de riesgo. Ninguna edita un E2E existente.

| Hueco | Qué se perdería | Prueba que falta | Dónde va |
| --- | --- | --- | --- |
| G1 | Que una página que lanza al dibujarse no se lleve el shell. Con una sola raíz de React y sin un límite de error por página, el error desmonta el árbol entero; plan-f10b.md, riesgo 5, da por hecho que el alumno no nota nada. | «a route that cannot be drawn is reported and the menu keeps working»: la porción `guide` con un título de módulo que no es texto, `expectIssue(/No se pudo mostrar/)` y «Biblioteca» abre desde el menú. Tiene que pasar contra la base. F10b necesita además el límite de error. | `qa/e2e/specs/boot-order.spec.ts` (F10a) |
| G2 | El orden completo de las etapas, con `progressStage` entre la compuerta y el shell. El contrato de F10b y el código de su plan listan cuatro etapas. | «the stages run as tokens, session, content, progress and shell», sobre `BOOT_STAGES`. | `frontend/src/app/boot/boot-stages.spec.tsx` (F10b) |
| G3 | Que el arranque le pase a `init` del motor de campaña la evidencia guardada del laboratorio. El refresco antes de cada vista lo tapa en la pantalla. | «initCampaign hands the campaign engine both catalogs and the saved lab evidence». | `frontend/src/app/routes/page-engines.spec.ts` (F10b) |
| G4 | Que la descarga sea `application/json`, quite el enlace y libere la URL al segundo. | «downloads the text as a JSON blob, removes the link and releases the URL after 1 s». | `frontend/src/shared/lib/download-file.spec.ts` |
| G5 | Que la primera acción después de una carga con descartes guarde el estado podado sin perder el respaldo. | «saving after a load with discards writes the pruned state and keeps the backup». | `frontend/src/entities/guide/model/route-store.spec.ts` |
| G6 | Que una nota que no es texto se descarte y se cuente. | «drops a note that is not a string and counts it». | `frontend/src/entities/guide/model/parse-route-progress.spec.ts` |
| G7 | Que una nota vaciada siga vacía al volver a abrir. | «an emptied note stays empty after saving and opening again». | `frontend/src/entities/guide/model/route-store.spec.ts` |
| G8 | Que el arranque no deje ningún intervalo corriendo. | «the start registers no interval», contando `setInterval` con `addInitScript`. Si la base no lo cumple en un navegador, se informa y va como spec de `startTaller`. | `qa/e2e/specs/boot-order.spec.ts` (F10a) |
| G9 | Que sin cuenta no se toque el progreso del navegador. | «behind the access the stored progress stays as it was»: `seedRaw(frozenProgress)`, `sessionAccount: null`, `rawSnapshot` igual y `rawWrites` vacío. | `qa/e2e/specs/boot-order.spec.ts` (F10a) |
| G10 | Que un 429 de una porción con un `Retry-After` que no entra falle enseguida con `status`. | «fails at once with status when a portion answers a 429 whose Retry-After does not fit». | `frontend/src/shared/api/content/api-content-source.spec.ts` |

## 5. Filas del borrador que no están en la base

El borrador salió de `431c9d90` y de planes. Estas filas ya no corresponden a ningún escenario:

- Los 38 escenarios de `app-shell-check` que retiró F8 (b, c, d, e, h, «async areas», «seguridad», «almacenamiento sin escritura» y «respaldos»).
- «borrar todo: confirm-reset reinicia cada adaptador y deja el recorrido en blanco»: hoy son B5 y B6.
- «borrar todo: los tres pedidos del servidor van antes del primer reinicio local»: hoy es B6.
- «TallerCampaign publishes exactly the seven methods…»: hoy publica tres (B3).
- Las importaciones «se combina sin omisiones con los adaptadores reales»: hoy son B12 y B13. La E2E condicional de plan.md, §4, paso 4, no hace falta: `method-files.spec.ts` ya importa las dos exportaciones.
- «a failed content request (rejected / version / shape)»: hoy los casos son B25 a B31 y los de la API, B35 a B41.
- «almacén: desmarcar un paso, quitar un favorito y vaciar una nota…»: la base ya no desmarca el paso (S13).

## 6. Los arneses de `qa/lib`

`app-adapters.ts`, `boot-harness.ts`, `app-shell-harness.ts` y `fake-dom.ts` salen con los checks, y `legacy-sources.ts` sale por F10-Q3. Ninguno tiene escenarios propios, pero otros los usan: `dist-content-check.ts` importa `boot-harness.ts`, e `import-cases.ts` importa `app-shell-harness.ts` y `legacy-sources.ts`. Los dos se adaptan en el mismo corte (plan-f10b.md, T025 y T028).
