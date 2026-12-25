import { campaignEngine, CAMPAIGN_PROGRESS_KEY } from '../../entities/campaign';
import { exerciseCatalog, LAB_PROGRESS_KEY, parseSavedLab } from '../../entities/exercise';
import { MILESTONE_IDS, parseRouteProgress, ROUTE_PROGRESS_KEY } from '../../entities/guide';
import { sessionStore } from '../../entities/session';
import { SYSTEMS_PROGRESS_KEY, systemsEngine } from '../../entities/systems-workshop';
import {
  COPY_KEY,
  QUEUE_KEY,
  spacePrefix,
  blankSnapshot,
  archiveKey,
  createMemoryStorage,
  createProgressSync,
  createSpaceStorage,
  EPOCH_COPY_KEY,
  createTabStorage,
  mergeSpace,
  createSyncTransport,
  queuedIds,
  readV1Candidate,
  sharedModeKey,
  shareProgressSync,
  sweepSpaces,
  type EnumerableStorage,
  type ProgressSyncEngine,
  type SignOutChoice,
  type SpaceStorage,
  type SyncTransport,
  type StorageMode,
  type V1Keys,
  type V1Parsers,
} from '../../features/progress-sync';
import { bindProgressStorage } from '../../shared/lib/progress-storage';
import { reloadDocument } from '../../shared/lib/reload-document';
import { apiClient } from '../account/api-client';
import { getContent } from '../content/content';
import { publishedVersion } from './content-version';
import { createProgressContext } from './progress-context';
import {
  REMEMBERED_ACCOUNT_KEY,
  forgetRememberedAccount,
  readRememberedAccount,
  rememberAccount,
} from './remembered-account';
import { progressStores } from './store-adapters';
import { joinTabs, tellTabs } from './tab-channel';

export const V1_KEYS: V1Keys = {
  route: ROUTE_PROGRESS_KEY,
  lab: LAB_PROGRESS_KEY,
  campaign: CAMPAIGN_PROGRESS_KEY,
  systems: SYSTEMS_PROGRESS_KEY,
};

export interface ProgressEnvironment {
  localStorage(): EnumerableStorage | null;
  sessionStorage(): EnumerableStorage | null;
  listen(engine: ProgressSyncEngine, userId: number, tab: EnumerableStorage): void;
  now(): number;
}

export function chooseMode(local: EnumerableStorage | null, userId: number): StorageMode {
  if (local === null) return 'blocked';
  return local.getItem(sharedModeKey(userId)) === '1' ? 'shared' : 'browser';
}

// The tabs of an account share its space: this is what another one did to it.
function followOtherTab(
  engine: ProgressSyncEngine,
  userId: number,
  { key, oldValue, newValue }: StorageEvent,
  local: EnumerableStorage | null,
): void {
  const space = spacePrefix(userId);
  if (key === space + COPY_KEY || key === space + QUEUE_KEY) engine.onSpaceChanged();
  if (key === sharedModeKey(userId) && newValue === '1') engine.onSharedElsewhere();
  const accountLeft = key === REMEMBERED_ACCOUNT_KEY && oldValue === String(userId);
  // Turning the shared computer on forgets the account too, and this document goes on in memory.
  if (accountLeft && newValue !== oldValue && chooseMode(local, userId) !== 'shared')
    reloadDocument();
}

// What the tabs tell each other works where `storage` says nothing: in the memory of each tab.
function hearTab(
  engine: ProgressSyncEngine,
  userId: number,
  tab: EnumerableStorage,
  news: unknown,
): void {
  const { mode } = engine.state.getState();
  if (news === 'news' && mode !== 'browser') engine.onNews();
  // Only an engine that waited for a sign-in does something with it.
  if (news === 'signed-in') engine.resume();
  if (news === 'signed-out') leaveAccount(userId, tab, browserEnvironment.localStorage());
}

// What was set aside by a «Borrar todo» stays, as the engine leaves it.
export function discardSpace(userId: number, places: readonly EnumerableStorage[]): void {
  const [first, ...others] = places;
  const account = createSpaceStorage(userId, first, ...others);
  const setAside = account.getItem(EPOCH_COPY_KEY);
  account.clear();
  if (setAside !== null) account.setItem(EPOCH_COPY_KEY, setAside);
}

// Set once another tab signed the account out: this document is on its way out.
let leaving = false;

// What had not been sent waits for its account; with nothing waiting, nothing of it stays.
function leaveAccount(
  userId: number,
  tab: EnumerableStorage,
  local: EnumerableStorage | null,
): void {
  leaving = true;
  // What is still on its way is written in this document only.
  space.switchBacking(createMemoryStorage());
  for (const place of local === null ? [tab] : [tab, local])
    if (queuedIds(place, userId).length === 0) discardSpace(userId, [place]);
  reloadDocument();
}

// From the moment the account is known: a sign-out in another tab may arrive while this one opens.
export function watchForSignOut(
  userId: number,
  environment: ProgressEnvironment = browserEnvironment,
): void {
  joinTabs(userId, (news) => {
    if (news !== 'signed-out') return;
    const tab = createTabStorage(environment.sessionStorage());
    leaveAccount(userId, tab, environment.localStorage());
  });
}

// A page that «Atrás» brings back shows what it had: not to be trusted unless the browser keeps the
// space and it is still of this account.
function onRestored(engine: ProgressSyncEngine, userId: number, persisted: boolean): void {
  if (!persisted) return;
  const here = readRememberedAccount(browserEnvironment.localStorage());
  if (engine.state.getState().mode !== 'browser' || here !== userId) reloadDocument();
}

// A document that found the browser full went on in the memory of the tab: what it holds goes back
// when it fits, and the tab goes on in memory while it does not.
function takeBackFromTab(
  tab: EnumerableStorage,
  local: EnumerableStorage,
  userId: number,
): StorageMode {
  if (mergeSpace(tab, local, userId)) return 'browser';
  mergeSpace(local, tab, userId, 'keep');
  return 'blocked';
}

export const browserEnvironment: ProgressEnvironment = {
  localStorage() {
    try {
      const storage = window.localStorage;
      storage.getItem(sharedModeKey(0));
      return storage;
    } catch {
      return null;
    }
  },
  sessionStorage() {
    try {
      const storage = window.sessionStorage;
      storage.getItem(sharedModeKey(0));
      return storage;
    } catch {
      return null;
    }
  },
  listen(engine, userId, tab) {
    joinTabs(userId, (news) => hearTab(engine, userId, tab, news));
    window.addEventListener('pageshow', ({ persisted }) => onRestored(engine, userId, persisted));
    // The window may stay visible while the student goes on in another device.
    window.addEventListener('focus', () => engine.onVisible());
    window.addEventListener('storage', (event) =>
      followOtherTab(engine, userId, event, browserEnvironment.localStorage()),
    );
    window.addEventListener('online', () => engine.onOnline());
    window.addEventListener('pagehide', () => engine.onPageHide());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') engine.onHidden();
      else engine.onVisible();
    });
  },
  now: () => Date.now(),
};

const v1Parsers: V1Parsers = {
  route: (raw) => parseRouteProgress(raw, getContent().guide).state,
  lab: (raw) => parseSavedLab(raw, exerciseCatalog.byId).state,
  campaign: (raw) => campaignEngine.parseSaved(raw).state,
  systems: (raw) => systemsEngine.parseSaved(raw).state,
};

let engine: ProgressSyncEngine | null = null;
let space = createSpaceStorage(0, createMemoryStorage());

// Once answered, the question about the v1 waits for another visit: each page of the workshop is
// another document, and a «Sí» may still be on its way when the student leaves this one.
const answeredKey = (userId: number): string => `taller-v1-respondido:${userId}`;
let settleV1: () => void = () => undefined;

function rememberingTheAnswer(created: ProgressSyncEngine): ProgressSyncEngine {
  return {
    ...created,
    answerImport(yes) {
      const question = created.state.getState().importQuestion;
      // The second question of a file from Método is not about the v1.
      if (question?.source === 'storage' && (question.stage === 'offer' || !yes)) settleV1();
      return created.answerImport(yes);
    },
  };
}

export function appProgressSync(): ProgressSyncEngine {
  engine ??= rememberingTheAnswer(createEngine());
  return engine;
}

function announcingNews(transport: SyncTransport): SyncTransport {
  return {
    ...transport,
    async sendBatch(envelope, userId) {
      const outcome = await transport.sendBatch(envelope, userId);
      if (outcome.kind === 'answered' && outcome.response.revision > envelope.knownRevision)
        tellTabs(userId, 'news');
      return outcome;
    },
  };
}

function createEngine(): ProgressSyncEngine {
  return createProgressSync({
    transport: announcingNews(
      createSyncTransport({
        client: apiClient,
        fetch: (input, init) => window.fetch(input, init),
        readCookies: () => document.cookie,
      }),
    ),
    stores: progressStores(
      {
        getItem: (key) => space.getItem(key),
        setItem: (key, value) => space.setItem(key, value),
        removeItem: (key) => space.removeItem(key),
      },
      blankSnapshot,
    ),
    scheduler: {
      now: () => Date.now(),
      setTimeout: (run, delayMs) => window.setTimeout(run, delayMs),
      clearTimeout: (handle) => window.clearTimeout(handle as number),
    },
    randomFill: (bytes) => crypto.getRandomValues(bytes),
  });
}

// The stores never open over the v1 keys: without an account space they keep what they hold here.
export function bindWithoutAccount(): void {
  bindProgressStorage({ storage: createMemoryStorage(), persistence: () => 'blocked' });
}

// Leaves the space of the account where this document keeps it, with what others left of it.
function openAccountSpace(
  environment: ProgressEnvironment,
  local: EnumerableStorage | null,
  userId: number,
): { readonly mode: StorageMode; readonly tab: EnumerableStorage } {
  const tab = createTabStorage(environment.sessionStorage());
  // The tab may have been of another account: a reload does not empty its memory.
  sweepSpaces(tab, userId, environment.now());
  let mode = chooseMode(local, userId);
  if (mode === 'browser' && local !== null) {
    sweepSpaces(local, userId, environment.now());
    const before = readRememberedAccount(local);
    if (before !== null && before !== userId) tellTabs(before, 'signed-out');
    rememberAccount(local, userId);
    mode = takeBackFromTab(tab, local, userId);
  } else forgetRememberedAccount(local);
  // Another tab may have written the space again: the queue is sent from memory.
  if (mode === 'shared' && local !== null) {
    mergeSpace(local, tab, userId);
    local.removeItem(archiveKey(userId));
  }
  const initial = mode === 'browser' && local !== null ? local : tab;
  space = createSpaceStorage(userId, initial, tab, ...(local === null ? [] : [local]));
  return { mode, tab };
}

function chooseSharedComputer(
  local: EnumerableStorage,
  account: {
    readonly space: SpaceStorage;
    readonly tab: EnumerableStorage;
    readonly userId: number;
  },
): void {
  const save = (): void => local.setItem(sharedModeKey(account.userId), '1');
  try {
    save();
  } catch {
    // A full browser: the space goes to the memory of the tab first, which makes room.
    account.space.switchBacking(account.tab);
    mergeSpace(local, account.tab, account.userId);
    save();
  }
  forgetRememberedAccount(local);
}

let booting: Promise<void> = Promise.resolve();
let running = false;
let signingOut = false;

// Waits for a boot on its way and says whether the engine runs.
export async function bootedProgressSync(): Promise<boolean> {
  await booting.catch(() => undefined);
  return running;
}

// False when there is no running engine to tell.
export function endRunningProgressSync(choice: SignOutChoice): boolean {
  if (!running) return false;
  // What the views still save on the way out stays in this document, not in the tab.
  signingOut = true;
  appProgressSync().afterSignOut(choice);
  return true;
}

// The reload of a tab whose account changed, after offering a copy. What it kept in memory goes now:
// nothing sends it any more and a shared computer keeps nothing. The browser keeps it for its account.
export function reloadLeavingAccount(): void {
  if (appProgressSync().state.getState().mode !== 'browser') endRunningProgressSync('discard');
  reloadDocument();
}

export function bootProgressSync(
  userId: number,
  environment: ProgressEnvironment = browserEnvironment,
): Promise<void> {
  booting = prepareProgressSync(userId, environment);
  return booting;
}

async function prepareProgressSync(
  userId: number,
  environment: ProgressEnvironment,
): Promise<void> {
  watchForSignOut(userId, environment);
  // Signed out before the space was read: nothing of the account is written, nor the v1 keys.
  if (leaving) return bindWithoutAccount();
  const sync = appProgressSync();
  const local = environment.localStorage();
  const { mode, tab } = openAccountSpace(environment, local, userId);
  bindProgressStorage({
    storage: space,
    persistence: () => {
      const current = sync.state.getState().mode;
      return current === 'browser' ? 'browser' : current === 'blocked' ? 'blocked' : 'memory';
    },
  });
  settleV1 = () => tab.setItem(answeredKey(userId), '1');
  const offersV1 = local !== null && tab.getItem(answeredKey(userId)) === null;
  const contentVersion = publishedVersion() ?? sessionStore.getState().contentVersion ?? '';
  await sync.boot({
    userId,
    mode,
    space,
    context: createProgressContext(getContent(), contentVersion, blankSnapshot, MILESTONE_IDS),
    v1: {
      candidate: offersV1 ? readV1Candidate(local, V1_KEYS, userId) : null,
      keys: V1_KEYS,
      parsers: v1Parsers,
      storage: local ?? createMemoryStorage(),
    },
    createMemory: () => (signingOut ? createMemoryStorage() : tab),
    rememberSharedMode(shared) {
      if (local === null) return;
      if (shared) chooseSharedComputer(local, { space, tab, userId });
      else local.removeItem(sharedModeKey(userId));
    },
  });
  if (leaving) return;
  sync.start();
  running = true;
  shareProgressSync(sync);
  environment.listen(sync, userId, tab);
  const signedIn = (): void => tellTabs(userId, 'signed-in');
  if (sessionStore.getState().user?.id === userId) signedIn();
  // A new user object of this account means it signed in again; other changes of the store do not.
  sessionStore.subscribe((state, previous) => {
    if (state.user === previous.user || state.user === null) return;
    if (state.user.id === userId) {
      sync.resume();
      signedIn();
    }
    // Another account signed in over this document: the tabs of this one start again.
    else tellTabs(userId, 'signed-out');
  });
}
