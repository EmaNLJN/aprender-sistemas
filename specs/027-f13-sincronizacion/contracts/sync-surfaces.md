# Contrato de F13: las superficies de la sincronización

**Input**: [spec.md](../spec.md), [plan.md](../plan.md), [data-model.md](../data-model.md) y el [contrato del cliente v2 de D1c](../../007-d1-progreso-sincronizacion/contracts/sync-client-d1c.md) (PR #93, `plan/d1c-cliente-v2` en `2e743c00`). Las rutas son relativas a `frontend/src/`, salvo las de `qa/`. Una tarea que cambia una firma de este contrato lo cambia en el mismo commit.

## 1. `features/progress-sync`: lo que F13 suma al índice

```ts
// ui/account-line.ts
export interface AccountLine {
  readonly text: string;
  readonly family: 'synced' | 'pending' | 'problem';
}
export function accountLine(status: SyncStatus | null): AccountLine | null;

// ui/AccountStatusLine.tsx (default, reexportado con nombre): la línea del pie, en `#account-status`
interface AccountStatusLineProps {
  readonly sync: ProgressSync;
}

// ui/sync-toasts.ts
export function watchSyncToasts(
  store: StoreApi<ProgressSyncState>,
  notify: (message: string) => void,
): void;

// ui/unload-guard.ts
export function watchUnloadGuard(
  store: StoreApi<ProgressSyncState>,
  target: EventTarget,
  chosenExit: () => 'reload' | 'link' | null,
): void;

// ui/SyncNoticeStrip.tsx (default, reexportado con nombre)
interface SyncNoticeStripProps {
  readonly sync: ProgressSync;
  onSignIn(): void;
  reloadDocument(): void;
}

// ui/AccountMismatchDialog.tsx (default, reexportado con nombre)
interface AccountMismatchDialogProps {
  readonly sync: ProgressSync;
  reloadDocument(): void;
}

// ui/AccountChangedDialog.tsx (default, reexportado con nombre)
interface AccountChangedDialogProps {
  readonly lost: number;
  onDownload(): void;
  onContinue(): void;
}
```

| Pieza | Qué hace | Qué no hace |
| --- | --- | --- |
| `accountLine` | El texto de cada estado (data-model.md §2) | No dibuja |
| `watchSyncToasts` | Llama a `notify` una vez por transición (data-model.md §3), por lo que dura el documento | No decide reintentos ni lee la red |
| `watchUnloadGuard` | Pone y saca el oyente de `beforeunload` con `lostOnUnload` (data-model.md §7) | No queda puesto siempre (FR-037) |
| `SyncNoticeStrip` | La franja: `#sync-notices`, `aria-live="polite"`, sin `role`, montada siempre | No mueve el foco cuando aparece un aviso |
| `AccountMismatchDialog` | Con `accountMismatch`, el diálogo modal sin Esc (FR-019 a FR-022); sin él, nada | No muestra nombres, emails ni ids |
| `AccountChangedDialog` | «Cambiaste de cuenta», modal sin Esc (FR-016) | No recarga solo |

`app/progress-sync/app-progress-sync.ts` suma `reloadLeavingAccount()`: la recarga de «Recargar» y de «Seguir», que antes borra de la pestaña lo que la cuenta anterior tenía en memoria.

## 2. `shared/lib/reload-document.ts`

```ts
export function reloadDocument(): void; // de F11a; marca la recarga como elegida
export function chosenExit(): 'reload' | 'link' | null;
export function noteDeparture(destination: string): void;
export function watchFollowedLinks(page: Window): void;
```

`reloadDocument()` anota que la recarga fue elegida antes de llamar a `window.location.reload()`. Lo usan todas las recargas que el alumno eligió (research, R4). `watchFollowedLinks` y `noteDeparture` anotan un enlace a otro documento del taller. La marca vale para un solo `beforeunload` (data-model.md §7).

## 3. `app/`

```ts
// app/shell/Sidebar.tsx: una prop más, opcional
interface SidebarProps {
  // …las de F10b, sin cambios…
  readonly accountLine?: AccountLine | null;
}

// app/account/SyncNotices.tsx (default): la franja en `#sync-notices`
interface SyncNoticesProps {
  readonly sync: ProgressSync;
  readonly noticeHost: HTMLElement;
  readonly requestSignIn: RequestSignIn;
  reloadDocument(): void;
  leaveForOtherAccount(): void;
}

// app/account/other-account-exit.ts: la única salida cuando el ingreso termina con otra cuenta.
// Con cambios en memoria abre «Cambiaste de cuenta» (AccountChangedNotice); si no, recarga.
// Las páginas la reciben por `useOtherAccountExit()` (features/sign-in) y la pasan a `reauthenticate`.
export function leaveForOtherAccount(): void;

// app/account/other-account-exit-slot.ts: la misma salida para el laboratorio, que se empaqueta sin el
// motor; la raíz de la cuenta la deja ahí al montarse.
export function provideOtherAccountExit(leave: () => void): void;
export function takeOtherAccountExit(): void;

// app/legacy/watch-sync.ts, hasta que F10b lo mude a startTaller
export function watchSync(shell: { notify(message: string): void; onModeChange(): void }): void;
```

- **`AccountRoot`** provee `OtherAccountExitContext`, dibuja `<AccountChangedNotice>` y `<SyncNotices>`; el contenedor `#sync-notices` está en `index.html`, antes de `<main>`, hasta que F10b lo mude a `Shell`.
- **`Shell`** pasa a `Sidebar` la línea de `appProgressSync()`.
- **`AppRoot`** dibuja `<AccountMismatchDialog>` después de `#account-root`, y envuelve el árbol con `SignOutProgressContext` y `ProgressSyncContext` si la base no lo hace (plan, T001, D8).
- **`app.js`** llama a `watchSync` una vez, al final del arranque, con su toast. F10b lo pasa a `startTaller`.

## 4. `pages/account`

`SignOutFlow` envuelve el menú de la cuenta y vive aunque «Tu cuenta» se cierre: lee el puerto de D1c (`useSignOutProgress()`) y el motor (`useProgressSync()`), pasa a `signOut` `choose` y `onPhase`, y dibuja la pregunta como hermana del diálogo. `SignOutSection` no recibe props: lee `useSignOutContext()` y suma, junto a «Salir», «Tu progreso» y la nota de su modo (data-model.md §6). Todo es interno de la página.

## 5. El DOM que fijan los E2E

| Qué | Cómo se ubica | Por qué así |
| --- | --- | --- |
| La línea de la cuenta en el pie | `.sidebar .account-status` | No es una región viva ni tiene rol (FR-008) |
| La franja | `#sync-notices` | No tiene rol (FR-013), como `#toast` |
| Un aviso | `#sync-notices .sync-notice` | Su texto va en un solo `<p>` |
| El diálogo de cuenta distinta | `getByRole('alertdialog', { name: 'Esta pestaña quedó con otra cuenta' })` | Rol y nombre |
| «Cambiaste de cuenta» | `getByRole('alertdialog', { name: 'Cambiaste de cuenta' })` | Rol y nombre |
| La pregunta al salir | `getByRole('dialog', { name: 'Hay cambios que no llegaron a tu cuenta' })` | Rol y nombre |
| «Tu progreso» | `getByRole('term')` y `getByRole('definition')` dentro de «Tu cuenta» | Lista de definición |

En una corrida sin problemas, `getByRole('status')` encuentra sólo `#toast` y `getByRole('alert')`, nada (SC-008).

## 6. `qa/e2e`

```ts
// qa/e2e/lib/sync-replies.ts
export const OFFLINE: ApiReply; // { status: 0, abort: true }
export const ANOTHER_STUDENT: PublishedAccount; // id 52
export interface SyncReplyOptions {
  readonly serverTimeShiftMs?: number;
  readonly rejected?: number;
}
export function syncReply(call: ApiCall, contentVersion: string, options?: SyncReplyOptions): ApiReply;
export function progressPhoto(contentVersion: string, overrides?: Record<string, unknown>): Record<string, unknown>;

// qa/e2e/lib/unload-dialogs.ts
export function countUnloadDialogs(page: Page): () => number;

// qa/e2e/pages/shell.ts (suma)
readonly accountStatus: Locator;
readonly syncNotices: Locator;
readonly mismatchDialog: Locator;
readonly accountChangedDialog: Locator;
syncButton(name: string): Locator;
mismatchButton(name: string): Locator;
accountChangedButton(name: string): Locator;

// qa/e2e/pages/account.ts (suma)
readonly question: Locator;
readonly progressLabel: Locator;
readonly progress: Locator;
questionButton(name: string): Locator;

// qa/e2e/pages/access.ts (suma)
accessDialog(): Locator;
signInFromDialog(email: string, password: string): Promise<void>;

// qa/e2e/fixtures/index.ts (suma)
// opción: syncNotices: 'none' | 'allowed' (por omisión 'none')
// fixture automática: quietSync; con 'none', cero eventos de F13 durante todos los documentos del escenario
```

El método privado `upToDateSync(call)` del doble de D1c pasa a devolver `syncReply(call, this.contentVersion)`.


## 7. Precisiones de cierre del plan (2026-11-02)

- `EpochNotice` confirma contra la referencia de `EpochChange` presentada al alumno. Si sigue siendo la vigente, llama a `discardEpochCopy()` y después a `dismissEpochChange()`: la primera acción de D1c sólo quita la copia. No se atribuye al motor la eliminación del aviso.
- «Descargar una copia» en la pregunta al salir no resuelve `choose`. El alumno conserva la pregunta abierta; «Salir sin enviarlos» responde `discard`. Es la recomendación 3 de plan.md, que precisa la frase de §5 del contrato D1c sin cambiar su interfaz.
- `leaveForOtherAccount` conserva el archivo descargable del motor cuando intercepta la recarga por ingreso con otra cuenta. No busca después el archivo en el motor de la cuenta nueva.
- La aparición de `accountMismatch` resuelve con `keep` la pregunta de salida pendiente si lo que quedó está en el navegador. En memoria, la pregunta sigue y cambia su motivo (data-model.md §6). Cuando exista el diálogo de cuenta distinta, tiene prioridad.
- `quietSync` observa todo el escenario, incluidos avisos transitorios y recargas. Los escenarios anteriores con errores deliberados se exceptúan en una lista de títulos exactos/motivos; el criterio de cero es para el doble al día. No se editan sus escenarios para instalar la observación.

Puerto de pruebas adicional de T023, en `qa/e2e/lib/quiet-sync.ts`:

```ts
export interface QuietSyncObservation {
  readonly events: readonly string[];
  stop(): Promise<void>;
}
export function observeQuietSync(page: Page): Promise<QuietSyncObservation>;
```
