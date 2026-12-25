# Data model de F13: lo que el alumno ve de la sincronización

**Input**: [spec.md](./spec.md), [plan.md](./plan.md) y [research.md](./research.md). El estado que se dibuja es el de D1c ([contrato del cliente v2](../007-d1-progreso-sincronizacion/contracts/sync-client-d1c.md), §2 y §3, PR #93, `plan/d1c-cliente-v2` en `2e743c00`). F13 no guarda nada: este documento dice cómo se traduce ese estado a lo que se ve, y los estados chicos que viven en la interfaz.

## 1. Lo que F13 lee de D1c

| Campo de `ProgressSyncState` | Para qué lo usa F13 |
| --- | --- |
| `status` | La línea de la cuenta, el aviso de la sesión vencida, el de la pestaña vieja, los toasts y la nota de «Salir» |
| `mode` | Los textos «en memoria» (`shared` o `blocked`), las opciones de la pregunta al salir y los del diálogo de cuenta distinta |
| `unsentCount` | Si un episodio con problema dejó algo para avisar a la vuelta (los toasts) |
| `lostOnUnload` | La confirmación al cerrar, el aviso de la pestaña vieja en memoria y «Cambiaste de cuenta» |
| `clockSkewMs` | El aviso del reloj |
| `rejectedCount` y `acknowledgedRejections` | El aviso de los rechazos, que cuenta la diferencia |
| `acceptedCount` | Si de lo que esperaba llegó algo (el toast de la vuelta) |
| `accountMismatch` | El diálogo de cuenta distinta y si la pregunta al salir se reemplaza |
| `epochChange` | El aviso de la época, con su copia |

F13 no lee `importQuestion`, `lastImport`, `importNotice` ni `busy` (son de F11d y de F8).

**Las acciones que llama:** `downloadUnsent()`, `downloadEpochCopy()`, `discardEpochCopy()`, `dismissEpochChange()` y `acknowledgeRejected()` del motor, y el puerto de `signOut` de D1c (`progress`, `choose` y `onPhase`).

## 2. La línea de la cuenta

`accountLine(status)` devuelve `null` con `status` en `null` (FR-005) y, si no, el texto y la familia del punto:

| `status` | Texto | Familia | Color del punto |
| --- | --- | --- | --- |
| `synced` | Sincronizado con tu cuenta | `synced` | `--color-green` (el de hoy) |
| `pending` | Enviando a tu cuenta… | `pending` | `--color-muted` |
| `offline` | Sin conexión con el taller | `problem` | `--color-recommended` |
| `error` | No pudimos sincronizar | `problem` | `--color-recommended` |
| `signed-out` | Sesión vencida | `problem` | `--color-recommended` |
| `outdated` | Pestaña vieja | `problem` | `--color-recommended` |

El punto lleva `aria-hidden="true"`; la línea no tiene `role` ni `aria-live` (FR-006 y FR-008). En «Tu cuenta», el mismo texto va en una lista de definición: `<dt>Tu progreso</dt><dd>…</dd>` (FR-007).

## 3. Los toasts

La memoria es el episodio en curso: `null`, o lo que el servidor llevaba aceptado al empezar y si desde entonces se perdió algo. Con cada cambio del almacén:

1. Sin episodio, empieza uno si el estado nuevo es `offline`, `error` o `signed-out` y `unsentCount` es mayor que 0. Con episodio, «se perdió algo» queda marcado si sube `rejectedCount` o aparece un `epochChange` con otro `resetAt`. Con `synced`, el episodio termina.
2. Si el estado no cambió, no sale nada.
3. Si el estado nuevo es `offline` o `error` y el anterior era `synced` o `pending`, sale el toast del problema.
4. Si el estado nuevo es `synced`, hay episodio, `acceptedCount` subió desde que empezó y no se perdió nada, sale «Listo: tus cambios llegaron a tu cuenta.».

| Toast | Navegador (`browser`) | En memoria (`shared` o `blocked`) |
| --- | --- | --- |
| Sin conexión | Sin conexión con el taller. Tus cambios quedan en este navegador y se envían cuando vuelva. | Sin conexión con el taller. Tus cambios viven sólo en esta pestaña: no la cierres hasta que se envíen. |
| Error | No pudimos sincronizar con el taller. Lo reintentamos solos. | No pudimos sincronizar con el taller. Lo reintentamos solos; no cierres la pestaña todavía. |
| La vuelta | Listo: tus cambios llegaron a tu cuenta. | Igual |

## 4. La franja

`activeNotices(input)` arma la lista en este orden. Cada aviso se va solo cuando su condición deja de cumplirse.

| Aviso | Condición | Texto | Botones | Cómo termina |
| --- | --- | --- | --- | --- |
| Pestaña vieja | `status === 'outdated'` | «Esta pestaña quedó vieja. Recargá la página para seguir sincronizando.» y, con `lostOnUnload` mayor que 0 en una pestaña sin `sessionStorage`, «Al recargar se pierden {n} cambios que no se enviaron.» | «Descargar lo que no se envió» (sólo con pérdida) y «Recargar» | Recargando |
| Sesión vencida | `status === 'signed-out'` | El de su modo (spec, «La franja»); en memoria y con `unsentCount` en 0, «Tu sesión venció. Ingresá para que lo que hagas llegue a tu cuenta.» | «Ingresar» | Cuando D1c vuelve a enviar |
| Época cambiada | `epochChange !== null` y `!epochChange.ownReset` | «Tu progreso se borró desde otra pestaña o dispositivo {cuándo}. Te mostramos tu cuenta como quedó.» y, con copia, «{n} cambios de esta pestaña no llegaron a enviarse antes del borrado, y guardamos una copia.» | Sin copia, «Entendido»; con copia, «Descargar la copia» y «Descartar la copia» | `dismissEpochChange()` sin copia, o `discardEpochCopy()` seguido de `dismissEpochChange()` tras confirmar; también termina si D1c lo quita |
| Rechazos | `rejectedCount > acknowledgedRejections`, y la diferencia es `{n}` | «{n} cambios no se pudieron guardar en tu cuenta. Por ahora siguen en este navegador, pero pueden perderse. Si se repite, avisale a quien administra el taller.»; en memoria (`shared` o `blocked`), «siguen en esta pestaña» (y «sigue en esta pestaña») | «Entendido» | `acknowledgeRejected()` |
| Reloj | `clockSkewMs !== null`, `|clockSkewMs| > 120 000` y no se usó «Entendido» | «El reloj de este dispositivo está {n} minutos {adelantado \| atrasado}. Tus cambios se guardan igual, pero pueden perder contra los de otro dispositivo. Corregí la fecha y la hora del dispositivo.» | «Entendido» | El desfase baja a 120 000 ms o menos, o «Entendido» por lo que dura el documento |

**Las formas singulares** (`{n}` igual a 1):

- «Al recargar se pierde 1 cambio que no se envió.»
- «1 cambio de esta pestaña no llegó a enviarse antes del borrado, y guardamos una copia.»
- «¿Descartar la copia? Ese cambio no se puede recuperar.»
- «1 cambio no se pudo guardar en tu cuenta. Por ahora sigue en este navegador, pero puede perderse. Si se repite, avisale a quien administra el taller.»
- «Esta pestaña tiene 1 cambio que no llegó a enviarse, y se pierde al recargar. Si lo querés, descargá una copia antes.»
- «La cuenta anterior tiene 1 cambio en esta pestaña que no llegó a enviarse, y se pierde al recargar. Si lo querés, descargá una copia antes.»
- «1 cambio no se pudo enviar: {motivo}.»

**`{cuándo}`** (research, R10): «hoy a las H:MM», «ayer a las H:MM», «el D de MES a las H:MM» y, de otro año, «el D de MES de AAAA a las H:MM», con «a la» para la una, en la hora local. Con `resetAt` en `null`, la frase termina en «dispositivo.».

## 5. Los estados de la interfaz

| Estado | Dónde vive | Valor inicial | Qué lo cambia |
| --- | --- | --- | --- |
| El reloj ya entendido | `useState` de `SyncNoticeStrip` | `false` | «Entendido» del reloj; nunca vuelve a `false` en el documento (L5) |
| La confirmación del descarte | `useState<EpochChange \| null>` de `EpochNotice` | `null` | «Descartar la copia» la abre; «Cancelar» la cierra; «Descartar» llama a `discardEpochCopy()` y luego a `dismissEpochChange()`, y el aviso se va; si cambió la referencia de época, exige otra confirmación |
| La pregunta al salir | `useSignOutQuestion` en `pages/account` | sin pregunta | `choose` la abre con lo que quedó; cada respuesta la cierra |
| Lo que se pierde al cambiar de cuenta | `otherAccountExit` (`app/account/other-account-exit.ts`), porque el ingreso puede pedirse desde cinco lugares | `null` | Cualquier ingreso que termina con otra cuenta y `lostOnUnload` mayor que 0 |

**Dónde empieza el foco.** Una excepción a FR-039: lo que se abre solo, encima de lo que el alumno está haciendo, empieza en su título (`tabIndex={-1}`) y no en un botón, para que una tecla que iba a la página no responda nada. Vale para los diálogos de cuenta distinta y «Cambiaste de cuenta», y para la pregunta al salir cuando aparece lejos de «Salir». El orden de los botones no cambia: la opción que no pierde nada va primero.

## 6. «Salir»

Las opciones salen de `SignOutLeftover.keepable`, que llena el puerto de «Salir»: `true` sólo si lo que quedó está guardado en el navegador. Coincide con el modo, salvo antes de que arranque el motor.

| Modo | Nota junto a «Salir» | Opciones de la pregunta |
| --- | --- | --- |
| `status === null` (el motor no arrancó) | La de `browser` | Las que diga `keepable`. No hay copia para descargar |
| `browser` | «Al salir, enviamos tus cambios a tu cuenta y borramos de este navegador lo que guardó.» | «Conservarlos y salir», «Descartarlos y salir» y «Volver al taller» |
| `shared` o `blocked` | «Al salir, enviamos tus cambios a tu cuenta. En este navegador no queda nada guardado.» | «Descargar una copia» (no cierra la pregunta), «Salir sin enviarlos» y «Volver al taller» |

| `reason` de D1c | Motivo en la pregunta |
| --- | --- |
| `offline` | no hay conexión con el taller |
| `signed-out` | tu sesión venció |
| `error`, `outdated` | el taller no responde |
| `still-writing` | seguiste escribiendo mientras salías |
| `rejected` | el taller no los aceptó (con uno solo, «no lo aceptó») |
| `erased` | tu progreso se borró desde otra pestaña o dispositivo |

`rejected` y `erased` son cambios que ya no llegan a la cuenta: lo que se perdió desde un momento dado lo dice `lostSince` (features/progress-sync). El puerto lo mira antes y después del envío, y la pregunta, desde que se abrió. En los dos casos pregunta con `keepable: false`, ofrece la copia sólo si el motor tiene algo para bajar y la salida no sigue sola. Con `still-writing` y `keepable` no hay pregunta: `choose` responde `keep`.

Con `accountMismatch` manda el diálogo de cuenta distinta: `choose` responde `stay` y una pregunta abierta se cierra con `stay`, en cualquier modo. Si la otra cuenta la descubre el propio cierre (409), se ve «La sesión cambió de cuenta» con «Recargar»; con `discard`, además, se borra el espacio.

La pregunta sigue al motor: la cantidad, el motivo y las opciones cambian mientras está abierta, y si todo llegó, la salida sigue sola. «Descargar una copia» aclara que el taller no la puede volver a importar, y Método rechaza ese archivo.

## 7. La confirmación al cerrar

El oyente de `beforeunload` está puesto si y sólo si `lostOnUnload > 0`. No llama a `preventDefault()` ante una recarga elegida, ni ante un enlace a otro documento del taller (la memoria es el `sessionStorage` de la pestaña y sigue ahí), salvo que `status` sea `offline`, porque la página puede no llegar. Con otra cuenta en la sesión, su diálogo no deja seguir ningún enlace. Sin `sessionStorage`, un enlace no cuenta como elegido. La elección (`chosenExit()`) vale para un solo `beforeunload` y no vuelve con una página restaurada por «Atrás».
