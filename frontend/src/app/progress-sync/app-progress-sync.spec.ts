import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  blankSnapshot,
  createMemoryStorage,
  type EnumerableStorage,
} from '../../features/progress-sync';
import { keysWithPrefix } from '../../features/progress-sync/model/account-space';
import { browserEnvironment, chooseMode } from './app-progress-sync';

const published = vi.hoisted(() => ({ fails: false }));

vi.mock('../content/content', () => ({
  getContent: () => {
    if (published.fails) throw new Error('not published');
    return {
      lab: {},
      quests: {},
      cores: {},
      essentials: {},
      campaign: {},
      workshops: {},
      guide: { resources: [], tracks: {} },
    };
  },
}));

const unreadableStorage = {
  ...createMemoryStorage(),
  getItem: (): string => {
    throw new Error('SecurityError');
  },
};

type Listener = (event: object) => void;
const reload = vi.fn();
let listeners = new Map<string, Listener[]>();

function addEventListener(type: string, listener: Listener): void {
  listeners.set(type, [...(listeners.get(type) ?? []), listener]);
}

function fire(type: string, event: object = {}): void {
  for (const listener of listeners.get(type) ?? []) listener(event);
}

// Like the real one: what a channel posts reaches the others of its name, never itself.
const channels = new Set<FakeChannel>();

class FakeChannel {
  private readonly heard: Listener[] = [];
  constructor(readonly name: string) {
    channels.add(this);
  }
  addEventListener(_type: 'message', listener: Listener): void {
    this.heard.push(listener);
  }
  postMessage(data: unknown): void {
    for (const other of channels)
      if (other !== this && other.name === this.name)
        for (const listener of other.heard) listener({ data });
  }
  close(): void {
    channels.delete(this);
  }
}

function stubWindow(localStorage: EnumerableStorage): void {
  listeners = new Map();
  channels.clear();
  vi.stubGlobal('window', {
    BroadcastChannel: FakeChannel,
    localStorage,
    fetch: () => Promise.reject(new TypeError('offline')),
    setTimeout: () => 1,
    clearTimeout: () => undefined,
    addEventListener,
    location: { reload },
  });
  vi.stubGlobal('document', {
    cookie: 'XSRF-TOKEN=t',
    visibilityState: 'visible',
    addEventListener,
  });
}

// The engine, the session and the storage binding are one per document: each test loads its own.
async function newDocument() {
  vi.resetModules();
  return {
    ...(await import('./app-progress-sync')),
    ...(await import('./progress-stage')),
    ...(await import('./sign-out-port')),
    ...(await import('../../entities/session')),
    ...(await import('../../shared/lib/progress-storage')),
    ...(await import('../../entities/guide')),
  };
}

function environmentWith(local: EnumerableStorage | null, tab = createMemoryStorage()) {
  return {
    localStorage: () => local,
    sessionStorage: () => tab,
    listen: () => undefined,
    now: () => 0,
  };
}

const QUEUED_NOTE = JSON.stringify({
  format: 1,
  touchedAt: '2026-10-28T12:00:00.000Z',
  operations: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      at: '2026-10-28T12:00:00.000Z',
      type: 'route.note',
      language: 'rust',
      field: 'learned',
      body: 'not sent yet',
    },
  ],
});

const account = (id: number) => ({ id }) as never;

const PHOTO = {
  userId: 41,
  epoch: 1,
  revision: 0,
  resetAt: null,
  contentVersion: '',
  serverTime: '2026-10-28T12:00:00.000Z',
  full: true,
  exercises: [],
  drafts: [],
  campaign: { seals: [], checkpoints: [] },
  workshops: { progress: [], objectives: [], steps: [] },
  route: { marks: [], quiz: [], notes: [] },
  preferences: null,
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });

// Answers the photo and applies every operation of a batch, leaving the account in `revision`.
function answeringFetch(sent: unknown[], revision = 0) {
  return (input: string, init: RequestInit = {}) => {
    if (input === '/api/progress') return Promise.resolve(json(PHOTO));
    const batch = JSON.parse(String(init.body)) as { operations: { id: string }[] };
    sent.push(...batch.operations);
    const results = batch.operations.map(({ id }) => ({ id, status: 'applied' }));
    return Promise.resolve(
      json({ ...PHOTO, revision, results, changes: { ...PHOTO, revision, full: false } }),
    );
  };
}

beforeEach(() => {
  published.fails = false;
  reload.mockClear();
  stubWindow(createMemoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('chooseMode', () => {
  it('runs in memory when the browser blocks storage', () => {
    expect(chooseMode(null, 41)).toBe('blocked');
  });

  it('runs in memory when this account chose the shared computer here', () => {
    const local = createMemoryStorage();
    local.setItem('taller-v2-compartida:41', '1');
    expect([chooseMode(local, 41), chooseMode(local, 7)]).toEqual(['shared', 'browser']);
  });
});

describe('browserEnvironment', () => {
  it('has no local storage when reading it throws', () => {
    stubWindow(unreadableStorage);
    expect(browserEnvironment.localStorage()).toBeNull();
  });
});

describe('bootProgressSync', () => {
  it.each([
    ['browser', null, 'browser', 'x'],
    ['memory', 'taller-v2-compartida:41', 'memory', null],
  ])('binds the account space: %s', async (_name, sharedKey, persistence, kept) => {
    const page = await newDocument();
    const local = createMemoryStorage();
    if (sharedKey !== null) local.setItem(sharedKey, '1');

    await page.bootProgressSync(41, environmentWith(local));
    const binding = page.boundProgressStorage();
    binding?.storage.setItem('k', 'x');

    expect(binding?.persistence()).toBe(persistence);
    expect(local.getItem('taller-v2:41:k')).toBe(kept);
  });

  it.each([
    ['no account imported it', null, true],
    ['another account imported it', '{"userId":7}', false],
  ])('offers the v1 progress only when %s', async (_name, mark, offered) => {
    const page = await newDocument();
    const local = createMemoryStorage();
    local.setItem('taller-laboratorio-v1', '{"version":1,"records":{"rust-01":{"solvedAt":5}}}');
    if (mark !== null) local.setItem('taller-v1-importado-marca', mark);

    await page.bootProgressSync(41, environmentWith(local));

    expect(page.appProgressSync().state.getState().importQuestion !== null).toBe(offered);
  });

  it('resumes when its account comes back, not on every change of the session', async () => {
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));
    await page.bootProgressSync(41, environmentWith(createMemoryStorage()));
    const resume = vi.spyOn(page.appProgressSync(), 'resume');

    page.sessionStore.setState({ contentVersion: 'another' });
    page.sessionStore.setState({ user: null });
    page.sessionStore.getState().applyUser(account(7));
    expect(resume).not.toHaveBeenCalled();

    page.sessionStore.setState({ user: null });
    page.sessionStore.getState().applyUser(account(41));
    expect(resume).toHaveBeenCalledTimes(1);

    // Signing in again over a session that never dropped the account: the 401 came from the sync.
    page.sessionStore.getState().applyUser(account(41));
    expect(resume).toHaveBeenCalledTimes(2);
  });
});

describe('what the engine hears from the browser', () => {
  it.each([
    ['online', 'visible', 'onOnline'],
    ['pagehide', 'visible', 'onPageHide'],
    ['visibilitychange', 'hidden', 'onHidden'],
    ['visibilitychange', 'visible', 'onVisible'],
    ['focus', 'visible', 'onVisible'],
  ] as const)('%s with the page %s calls %s', async (event, visibility, method) => {
    const page = await newDocument();
    await page.bootProgressSync(41);
    const heard = vi.spyOn(page.appProgressSync(), method);
    Object.assign(document, { visibilityState: visibility });

    fire(event);

    expect(heard).toHaveBeenCalledOnce();
  });
});

describe('what a tab tells the others of its account', () => {
  // A document of account 41 with its own tab storage, listening to the browser.
  async function openTab(local: EnumerableStorage, userId = 41) {
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(userId));
    const tab = createMemoryStorage();
    const environment = { ...page.browserEnvironment, sessionStorage: () => tab };
    await page.bootProgressSync(userId, environment);
    return { page, tab, port: page.createSignOutPort(environment) };
  }

  function sharedComputer() {
    const local = createMemoryStorage();
    local.setItem('taller-v2-compartida:41', '1');
    stubWindow(local);
    return local;
  }

  it.each(['afterSignOut', 'forgetAccount'] as const)(
    'starts the other tabs again after %s, also on a shared computer',
    async (leave) => {
      const local = sharedComputer();
      const leaving = await openTab(local);
      const other = await openTab(local);
      other.page.boundProgressStorage()?.storage.setItem('taller-learning-v1', 'private');

      leaving.port[leave]('discard');

      expect(reload).toHaveBeenCalledTimes(1);
      expect(keysWithPrefix(other.tab, 'taller-v2:')).toEqual([]);
    },
  );

  it('keeps in the other tab what it had not sent yet', async () => {
    const local = sharedComputer();
    const leaving = await openTab(local);
    const other = await openTab(local);
    other.page.boundProgressStorage()?.storage.setItem('cola', QUEUED_NOTE);

    leaving.port.afterSignOut('keep');

    expect(other.tab.getItem('taller-v2:41:cola')).toBe(QUEUED_NOTE);
  });

  it.each([
    ['on a shared computer', true, 1],
    ['in the browser mode, where storage already says it', false, 0],
  ])(
    'asks the others for news when its changes move the account, %s',
    async (_name, shared, asked) => {
      const local = createMemoryStorage();
      if (shared) local.setItem('taller-v2-compartida:41', '1');
      stubWindow(local);
      Object.assign(window, { fetch: answeringFetch([], 3) });
      const writing = await openTab(local);
      const other = await openTab(local);
      const heard = vi.spyOn(other.page.appProgressSync(), 'onNews');
      writing.page.routeStore.open({ resources: [], tracks: {} } as never);
      writing.page.routeStore.getProgress().notes.rust.learned = 'written';
      writing.page.routeStore.save();

      await writing.page.appProgressSync().flushNow();

      expect(heard).toHaveBeenCalledTimes(asked);
    },
  );

  it('says nothing when what it sent left the account as it was', async () => {
    const local = sharedComputer();
    Object.assign(window, { fetch: answeringFetch([], 0) });
    const writing = await openTab(local);
    const other = await openTab(local);
    const heard = vi.spyOn(other.page.appProgressSync(), 'onNews');
    writing.page.boundProgressStorage()?.storage.setItem('cola', QUEUED_NOTE);

    await writing.page.appProgressSync().flushNow();

    expect(heard).not.toHaveBeenCalled();
  });

  it.each([
    ['on a shared computer', true],
    ['in the browser mode', false],
  ])('wakes the other tabs when its account signs in again, %s', async (_name, shared) => {
    const local = createMemoryStorage();
    if (shared) local.setItem('taller-v2-compartida:41', '1');
    stubWindow(local);
    const other = await openTab(local);
    const expired = await openTab(local);
    const resume = vi.spyOn(other.page.appProgressSync(), 'resume');

    expired.page.sessionStore.getState().applyUser(account(41));

    expect(resume).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  });

  it('wakes them too when a tab opens with the session of the account', async () => {
    const local = sharedComputer();
    const other = await openTab(local);
    const resume = vi.spyOn(other.page.appProgressSync(), 'resume');

    await openTab(local);

    expect(resume).toHaveBeenCalledOnce();
  });

  it('wakes nobody when a tab opens with the account that the browser remembers', async () => {
    const local = sharedComputer();
    const other = await openTab(local);
    const resume = vi.spyOn(other.page.appProgressSync(), 'resume');

    const unanswered = await newDocument();
    await unanswered.bootProgressSync(41, {
      ...unanswered.browserEnvironment,
      sessionStorage: () => createMemoryStorage(),
    });

    expect(resume).not.toHaveBeenCalled();
  });

  it('starts them again when another account comes into the browser', async () => {
    const local = createMemoryStorage();
    stubWindow(local);
    await openTab(local);

    await openTab(local, 7);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('starts them again when another account signs in over this session', async () => {
    const local = sharedComputer();
    await openTab(local);
    const expired = await openTab(local);

    expired.page.sessionStore.getState().applyUser(account(41));
    expect(reload).not.toHaveBeenCalled();
    expired.page.sessionStore.getState().applyUser(account(7));

    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('«Salir» in one tab while another one is still opening', () => {
  // The session of the second tab has answered; its content or its photo are still on their way.
  async function openingTab() {
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));
    const tab = createMemoryStorage();
    const environment = { ...page.browserEnvironment, sessionStorage: () => tab };
    page.watchForSignOut(41, environment);
    return { page, tab, environment };
  }

  async function signOutElsewhere(local: EnumerableStorage): Promise<void> {
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));
    const environment = environmentWith(local);
    await page.bootProgressSync(41, environment);
    page.createSignOutPort(environment).afterSignOut('discard');
  }

  function expectNothingOfTheAccount(local: EnumerableStorage, tab: EnumerableStorage): void {
    expect(keysWithPrefix(local, 'taller-v2')).toEqual([]);
    expect(keysWithPrefix(tab, 'taller-v2')).toEqual([]);
    expect(reload).toHaveBeenCalledOnce();
  }

  it('starts again and writes nothing, when it happens before the space is read', async () => {
    const local = createMemoryStorage();
    stubWindow(local);
    const opening = await openingTab();

    await signOutElsewhere(local);
    await opening.page.bootProgressSync(41, opening.environment);
    opening.page.boundProgressStorage()?.storage.setItem('taller-learning-v1', 'late');

    expect(opening.page.boundProgressStorage()?.persistence()).toBe('blocked');
    expectNothingOfTheAccount(local, opening.tab);
  });

  it('writes nothing more when it happens while the photo travels', async () => {
    const local = createMemoryStorage();
    stubWindow(local);
    let arrive: () => void = () => undefined;
    const photo = new Promise<Response>((resolve) => {
      arrive = () => resolve(json({ ...PHOTO, revision: 3 }));
    });
    const opening = await openingTab();
    Object.assign(window, { fetch: () => photo });
    const booting = opening.page.bootProgressSync(41, opening.environment);
    Object.assign(window, { fetch: () => Promise.reject(new TypeError('offline')) });

    await signOutElsewhere(local);
    arrive();
    await booting;

    expectNothingOfTheAccount(local, opening.tab);
    await expect(opening.page.bootedProgressSync()).resolves.toBe(false);
  });

  it('hears it also when it opens on the remembered account, without the session', async () => {
    const local = createMemoryStorage();
    local.setItem('taller-v2-cuenta', '41');
    stubWindow(local);
    let arrive: () => void = () => undefined;
    const photo = new Promise<Response>((resolve) => {
      arrive = () => resolve(json({ ...PHOTO, revision: 3 }));
    });
    const opening = await newDocument();
    const tab = createMemoryStorage();
    const environment = { ...opening.browserEnvironment, sessionStorage: () => tab };
    Object.assign(window, { fetch: () => photo });
    const booting = opening.bootProgressSync(41, environment);
    Object.assign(window, { fetch: () => Promise.reject(new TypeError('offline')) });

    await signOutElsewhere(local);
    arrive();
    await booting;

    expectNothingOfTheAccount(local, tab);
  });

  it('keeps what was not sent', async () => {
    const local = createMemoryStorage();
    stubWindow(local);
    await openingTab();
    local.setItem('taller-v2:41:cola', QUEUED_NOTE);
    local.setItem('taller-v2:41:copia-epoca', 'set aside');
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));

    page.createSignOutPort(environmentWith(local)).afterSignOut('keep');

    expect(local.getItem('taller-v2:41:cola')).toBe(QUEUED_NOTE);
    expect(local.getItem('taller-v2:41:copia-epoca')).toBe('set aside');
  });
});

describe('a page restored by «Atrás»', () => {
  async function restoredPage(shared: boolean) {
    const local = createMemoryStorage();
    if (shared) local.setItem('taller-v2-compartida:41', '1');
    stubWindow(local);
    const page = await newDocument();
    await page.bootProgressSync(41);
    return local;
  }

  it('starts again on a shared computer, whoever is in', async () => {
    const local = await restoredPage(true);
    local.setItem('taller-v2-cuenta', '41');

    fire('pageshow', { persisted: false });
    expect(reload).not.toHaveBeenCalled();
    fire('pageshow', { persisted: true });

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('starts again in the browser mode only when its account is no longer the one of here', async () => {
    const local = await restoredPage(false);

    fire('pageshow', { persisted: true });
    expect(reload).not.toHaveBeenCalled();
    local.removeItem('taller-v2-cuenta');
    fire('pageshow', { persisted: true });

    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('what another tab does with the space', () => {
  // A booted document of account 41, listening to the browser.
  async function listeningPage() {
    const local = createMemoryStorage();
    stubWindow(local);
    const page = await newDocument();
    await page.bootProgressSync(41);
    const engine = page.appProgressSync();
    const spaceChanged = vi.spyOn(engine, 'onSpaceChanged');
    const sharedElsewhere = vi.spyOn(engine, 'onSharedElsewhere');
    const storageEvent = (key: string, oldValue: string | null, newValue: string | null) =>
      fire('storage', { key, oldValue, newValue });
    return { local, spaceChanged, sharedElsewhere, storageEvent };
  }

  it.each(['taller-v2:41:copia', 'taller-v2:41:cola'])(
    'reads again when %s changes',
    async (key) => {
      const { spaceChanged, storageEvent } = await listeningPage();

      storageEvent(key, null, '{}');
      storageEvent('taller-v2:7:cola', null, '{}');
      storageEvent('taller-v2:41:taller-learning-v1', null, '{}');

      expect(spaceChanged).toHaveBeenCalledTimes(1);
    },
  );

  it('leaves the browser when the account chose the shared computer in another tab', async () => {
    const { local, sharedElsewhere, storageEvent } = await listeningPage();

    storageEvent('taller-v2-compartida:7', null, '1');
    storageEvent('taller-v2-compartida:41', '1', null);
    expect(sharedElsewhere).not.toHaveBeenCalled();
    local.setItem('taller-v2-compartida:41', '1');
    storageEvent('taller-v2-compartida:41', null, '1');
    // The same choice forgets the account: this document goes on, in memory.
    storageEvent('taller-v2-cuenta', '41', null);

    expect(sharedElsewhere).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it.each([
    ['the account signed out', null],
    ['another account came in', '7'],
  ])('starts again when %s in another tab', async (_name, account) => {
    const { storageEvent } = await listeningPage();

    storageEvent('taller-v2-cuenta', null, '41');
    storageEvent('taller-v2-cuenta', '41', account);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('sends what this tab wrote when the other one signs out, since both share the queue', async () => {
    const local = createMemoryStorage();
    stubWindow(local);
    const sent: unknown[] = [];
    Object.assign(window, { fetch: answeringFetch(sent) });
    const leaving = await newDocument();
    await leaving.bootProgressSync(41, environmentWith(local));
    const writing = await newDocument();
    await writing.bootProgressSync(41, environmentWith(local));
    writing.routeStore.open({ resources: [], tracks: {} } as never);
    writing.routeStore.getProgress().notes.rust.learned = 'written in the other tab';
    writing.routeStore.save();

    await expect(leaving.appProgressSync().flushNow()).resolves.toEqual({ kind: 'sent' });

    expect(JSON.stringify(sent)).toContain('written in the other tab');
  });
});

describe('the memory of a shared computer', () => {
  it('keeps what was not sent for the next document of the tab', async () => {
    const local = createMemoryStorage();
    local.setItem('taller-v2-compartida:41', '1');
    const tab = createMemoryStorage();
    const first = await newDocument();
    await first.bootProgressSync(41, environmentWith(local, tab));
    first.boundProgressStorage()?.storage.setItem('cola', QUEUED_NOTE);

    const next = await newDocument();
    await next.bootProgressSync(41, environmentWith(local, tab));

    expect(next.appProgressSync().state.getState().unsentCount).toBe(1);
    expect(keysWithPrefix(local, 'taller-v2:')).toEqual([]);
  });

  it('takes what was not sent when the account turns the shared computer on', async () => {
    const local = createMemoryStorage();
    const tab = createMemoryStorage();
    const first = await newDocument();
    await first.bootProgressSync(41, environmentWith(local, tab));
    first.boundProgressStorage()?.storage.setItem('cola', QUEUED_NOTE);
    await first.appProgressSync().enterSharedMode();

    const next = await newDocument();
    await next.bootProgressSync(41, environmentWith(local, tab));

    expect(next.appProgressSync().state.getState().unsentCount).toBe(1);
    expect(keysWithPrefix(local, 'taller-v2:')).toEqual([]);
  });

  it('can be turned on with the browser full, without losing what was not sent', async () => {
    const items = createMemoryStorage();
    // No room for one more key while the space of the account is there.
    const local: EnumerableStorage = {
      get length() {
        return items.length;
      },
      key: (index) => items.key(index),
      getItem: (key) => items.getItem(key),
      removeItem: (key) => items.removeItem(key),
      setItem(key, value) {
        const isChoice = key === 'taller-v2-compartida:41';
        if (isChoice && keysWithPrefix(items, 'taller-v2:41:').length > 0)
          throw new Error('QuotaExceededError');
        items.setItem(key, value);
      },
    };
    const tab = createMemoryStorage();
    local.setItem('taller-v2:41:cola', QUEUED_NOTE);
    const first = await newDocument();
    await first.bootProgressSync(41, environmentWith(local, tab));

    await first.appProgressSync().enterSharedMode();
    const next = await newDocument();
    await next.bootProgressSync(41, environmentWith(local, tab));

    expect(local.getItem('taller-v2-compartida:41')).toBe('1');
    expect(next.appProgressSync().state.getState().unsentCount).toBe(1);
    expect(keysWithPrefix(local, 'taller-v2:')).toEqual([]);
  });

  it('takes what another tab wrote back into the browser, and sends it from memory', async () => {
    const local = createMemoryStorage();
    local.setItem('taller-v2-compartida:41', '1');
    local.setItem('taller-v2:41:cola', QUEUED_NOTE);
    local.setItem('taller-v2:7:cola', QUEUED_NOTE);
    const page = await newDocument();

    await page.bootProgressSync(41, environmentWith(local));

    expect(page.appProgressSync().state.getState().unsentCount).toBe(1);
    expect(keysWithPrefix(local, 'taller-v2:')).toEqual(['taller-v2:7:cola']);
  });

  it('leaves no archive of the imported v1 in the browser', async () => {
    const local = createMemoryStorage();
    local.setItem('taller-v2-compartida:41', '1');
    local.setItem('taller-v1-importado:41', '{"format":1,"imports":[]}');
    const page = await newDocument();

    await page.bootProgressSync(41, environmentWith(local));

    expect(local.getItem('taller-v1-importado:41')).toBeNull();
  });

  it('clears at «Salir» what another tab wrote in the browser meanwhile', async () => {
    const local = createMemoryStorage();
    local.setItem('taller-v2-compartida:41', '1');
    const page = await newDocument();
    await page.bootProgressSync(41, environmentWith(local));
    local.setItem('taller-v1-importado:41', '{"format":1,"imports":[]}');

    page.appProgressSync().afterSignOut('discard');

    expect(local.getItem('taller-v1-importado:41')).toBeNull();
  });

  it('is the storage of the tab of the browser', () => {
    const tab = createMemoryStorage();
    stubWindow(createMemoryStorage());
    Object.assign(window, { sessionStorage: tab });
    expect(browserEnvironment.sessionStorage()).toBe(tab);
    Object.assign(window, { sessionStorage: unreadableStorage });
    expect(browserEnvironment.sessionStorage()).toBeNull();
  });
});

describe('what a document left in the memory of the tab after the browser filled up', () => {
  it('goes back to the queue of the browser', async () => {
    const local = createMemoryStorage();
    const tab = createMemoryStorage();
    tab.setItem('taller-v2:41:cola', QUEUED_NOTE);
    const page = await newDocument();

    await page.bootProgressSync(41, environmentWith(local, tab));

    expect(local.getItem('taller-v2:41:cola')).toContain('not sent yet');
    expect(tab.length).toBe(0);
    expect(page.appProgressSync().state.getState().mode).toBe('browser');
  });

  it('stays in memory while the browser does not take it', async () => {
    const local = createMemoryStorage();
    const route = JSON.stringify({ ...blankSnapshot().route, minutes: 40 });
    local.setItem('taller-v2:41:taller-learning-v1', route);
    const full = {
      ...local,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const tab = createMemoryStorage();
    tab.setItem('taller-v2:41:cola', QUEUED_NOTE);
    const page = await newDocument();

    await page.bootProgressSync(41, environmentWith(full, tab));

    const sync = page.appProgressSync().state.getState();
    expect([sync.mode, sync.unsentCount]).toEqual(['blocked', 1]);
    expect(tab.getItem('taller-v2:41:taller-learning-v1')).toContain('"minutes":40');
    expect(local.getItem('taller-v2:41:taller-learning-v1')).toBe(route);
  });
});

describe('the question about the v1 of the browser, once answered', () => {
  const V1 = '{"version":1,"records":{"rust-01":{"solvedAt":5}}}';

  async function visit(userId: number, local: EnumerableStorage, tab: EnumerableStorage) {
    const page = await newDocument();
    await page.bootProgressSync(userId, environmentWith(local, tab));
    return page.appProgressSync();
  }

  it('is not asked again in the visit after «No es mío», and is to another account or in another one', async () => {
    const local = createMemoryStorage();
    local.setItem('taller-laboratorio-v1', V1);
    const tab = createMemoryStorage();

    await (await visit(41, local, tab)).answerImport(false);

    expect((await visit(41, local, tab)).state.getState().importQuestion).toBeNull();
    expect((await visit(7, local, tab)).state.getState().importQuestion).not.toBeNull();
    expect(
      (await visit(41, local, createMemoryStorage())).state.getState().importQuestion,
    ).not.toBeNull();
    expect(local.getItem('taller-laboratorio-v1')).toBe(V1);
  });

  it('is not asked again in the visit after a «Sí» that did not get through either', async () => {
    const local = createMemoryStorage();
    local.setItem('taller-laboratorio-v1', V1);
    const tab = createMemoryStorage();
    const first = await visit(41, local, tab);

    await first.answerImport(true);

    expect(first.state.getState().importNotice).not.toBeNull();
    expect((await visit(41, local, tab)).state.getState().importQuestion).toBeNull();
    expect(
      (await visit(41, local, createMemoryStorage())).state.getState().importQuestion,
    ).not.toBeNull();
    expect(local.getItem('taller-laboratorio-v1')).toBe(V1);
  });

  it.each([
    ['of the v1 of the browser', 'storage', null],
    ['of a file from Método', 'export', 'offered'],
  ] as const)('said to the second question %s', async (_name, source, expected) => {
    const local = createMemoryStorage();
    local.setItem('taller-laboratorio-v1', V1);
    const tab = createMemoryStorage();
    const first = await visit(41, local, tab);
    first.state.setState({
      importQuestion: { source, stage: 'confirm', summary: { solvedCount: 1, lastResultAt: null } },
    });

    await first.answerImport(false);

    const next = (await visit(41, local, tab)).state.getState().importQuestion;
    expect(next === null ? null : 'offered').toBe(expected);
  });
});

describe('«Salir», through the port of the account screens', () => {
  async function signingOut(local: EnumerableStorage, tab = createMemoryStorage()) {
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));
    const environment = environmentWith(local, tab);
    return { page, environment, port: page.createSignOutPort(environment) };
  }

  function browserWith(entries: Record<string, string>) {
    const local = createMemoryStorage();
    for (const [key, text] of Object.entries(entries)) local.setItem(key, text);
    return local;
  }

  it('clears the space after the sign-out when the engine never booted and nothing waits', async () => {
    const local = browserWith({
      'taller-v2-cuenta': '41',
      'taller-v2:41:taller-learning-v1': '{}',
      'taller-v2:41:copia-epoca': 'set aside',
      'taller-v1-importado:41': '{}',
    });
    const { port } = await signingOut(local);

    await expect(port.flushNow()).resolves.toEqual({ kind: 'sent' });
    port.afterSignOut('keep');

    expect(keysWithPrefix(local, '')).toEqual(['taller-v2:41:copia-epoca']);
  });

  it('says what stays unsent and keeps it when the engine never booted', async () => {
    const local = browserWith({ 'taller-v2-cuenta': '41', 'taller-v2:41:cola': QUEUED_NOTE });
    const tab = createMemoryStorage();
    tab.setItem('taller-v2:41:cola', QUEUED_NOTE);
    const { port } = await signingOut(local, tab);

    await expect(port.flushNow()).resolves.toEqual({
      kind: 'left',
      count: 1,
      reason: 'error',
      keepable: false,
    });
    port.afterSignOut('keep');

    expect(keysWithPrefix(local, '')).toEqual(['taller-v2:41:cola']);
  });

  const IN_BROWSER = { 'taller-v2:41:cola': QUEUED_NOTE };
  it.each([
    ['the browser holds the queue', IN_BROWSER, false, true],
    ['the shared computer is chosen', { 'taller-v2-compartida:41': '1' }, true, false],
    ['the browser keeps nothing', null, true, false],
    ['the tab has a queue of its own', IN_BROWSER, true, false],
  ])('without the engine, when %s it says so', async (_name, stored, inTab, keepable) => {
    const tab = createMemoryStorage();
    if (inTab) tab.setItem('taller-v2:41:cola', QUEUED_NOTE);
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));
    const local = stored === null ? null : browserWith(stored);
    const port = page.createSignOutPort(environmentWith(local, tab));

    await expect(port.flushNow()).resolves.toMatchObject({ kind: 'left', keepable });
  });

  it.each([
    ['in the browser', {}, true],
    ['on a shared computer', { 'taller-v2-compartida:41': '1' }, false],
  ])(
    'with the engine %s, says whether what is left can be kept',
    async (_name, stored, keepable) => {
      Object.assign(window, { fetch: async () => Promise.reject(new TypeError('offline')) });
      const local = browserWith({ 'taller-v2:41:cola': QUEUED_NOTE, ...stored });
      const tab = createMemoryStorage();
      tab.setItem('taller-v2:41:cola', QUEUED_NOTE);
      const { page, environment, port } = await signingOut(local, tab);
      await page.bootProgressSync(41, environment);

      await expect(port.flushNow()).resolves.toMatchObject({ kind: 'left', count: 1, keepable });
    },
  );

  it.each([
    ['refused', { rejectedCount: 1 }, { reason: 'rejected', count: 1 }],
    [
      'erased elsewhere',
      { epochChange: { resetAt: null, ownReset: false, copy: { count: 2, persisted: true } } },
      { reason: 'erased', count: 2 },
    ],
    ['all taken', { acceptedCount: 1 }, null],
  ])('says what did not arrive when the engine sent and %s', async (_name, during, lost) => {
    const local = browserWith({});
    Object.assign(window, { fetch: async () => Promise.reject(new TypeError('offline')) });
    const { page, environment, port } = await signingOut(local);
    await page.bootProgressSync(41, environment);
    const sync = page.appProgressSync();
    vi.spyOn(sync, 'flushNow').mockImplementation(async () => {
      sync.state.setState(during);
      return { kind: 'sent' };
    });

    await expect(port.flushNow()).resolves.toEqual(
      lost === null ? { kind: 'sent' } : { kind: 'left', ...lost, keepable: false },
    );
  });

  it('discards what the person discards, also without the engine', async () => {
    const local = browserWith({ 'taller-v2:41:cola': QUEUED_NOTE });
    const { port } = await signingOut(local);

    port.afterSignOut('discard');

    expect(local.length).toBe(0);
  });

  it.each(['with', 'without'])(
    'forgets everything of a deleted account, %s the engine running',
    async (engine) => {
      const setAside = JSON.stringify({
        ...(JSON.parse(QUEUED_NOTE) as object),
        epoch: 1,
        createdAt: '2026-10-28T12:00:00.000Z',
      });
      const local = browserWith({
        'taller-v2:41:cola': QUEUED_NOTE,
        'taller-v2:41:copia-epoca': setAside,
        'taller-v1-importado:41': '{}',
        'taller-v2:7:cola': QUEUED_NOTE,
      });
      Object.assign(window, { fetch: answeringFetch([]) });
      const { page, environment, port } = await signingOut(local);
      if (engine === 'with') await page.bootProgressSync(41, environment);

      port.forgetAccount();

      expect(keysWithPrefix(local, '')).toEqual(['taller-v2:7:cola']);
    },
  );

  it.each(['with', 'without'])(
    'discards its own and leaves the other account remembered, %s the engine running',
    async (engine) => {
      const local = browserWith({
        'taller-v2:41:cola': QUEUED_NOTE,
        'taller-v2:52:cola': QUEUED_NOTE,
      });
      Object.assign(window, { fetch: async () => Promise.reject(new TypeError('offline')) });
      const { page, environment, port } = await signingOut(local);
      if (engine === 'with') await page.bootProgressSync(41, environment);
      // The other account signed in to this browser since.
      local.setItem('taller-v2-cuenta', '52');

      port.afterSignOut('discard');

      expect(keysWithPrefix(local, 'taller-v2:41:')).toEqual([]);
      expect(local.getItem('taller-v2:52:cola')).toBe(QUEUED_NOTE);
      expect(local.getItem('taller-v2-cuenta')).toBe('52');
    },
  );

  it('waits for the engine that is booting and lets it send', async () => {
    const local = browserWith({ 'taller-v2:41:cola': QUEUED_NOTE });
    const sent: unknown[] = [];
    Object.assign(window, { fetch: answeringFetch(sent) });
    const { page, environment, port } = await signingOut(local);

    const booting = page.bootProgressSync(41, environment);
    await expect(port.flushNow()).resolves.toEqual({ kind: 'sent' });
    await booting;

    expect(sent).toHaveLength(1);
  });

  it('leaves nothing for the next visit of the tab, whatever the views save while leaving', async () => {
    const local = createMemoryStorage();
    const tab = createMemoryStorage();
    const { page, environment, port } = await signingOut(local, tab);
    await page.bootProgressSync(41, environment);

    port.afterSignOut('discard');
    page.boundProgressStorage()?.storage.setItem('taller-learning-v1', 'written on the way out');

    expect(tab.length).toBe(0);
    expect(local.getItem('taller-v2-cuenta')).toBeNull();
  });
});

describe('reloading to leave an account behind', () => {
  // A document of account 41 with something typed, while the browser already remembers another.
  async function leaving(local: EnumerableStorage) {
    stubWindow(local);
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));
    const tab = createMemoryStorage();
    // What a document that found the browser full left behind.
    tab.setItem('taller-v2:41:cola', QUEUED_NOTE);
    await page.bootProgressSync(41, environmentWith(local, tab));
    page.boundProgressStorage()?.storage.setItem('taller-learning-v1', 'typed');
    local.setItem('taller-v2-cuenta', '52');
    local.setItem('taller-v2:52:cola', QUEUED_NOTE);
    return { page, tab };
  }

  it.each(['the shared computer', 'a full browser'])(
    'on %s clears what the tab holds of it and nothing of the other account',
    async (memory) => {
      const local = createMemoryStorage();
      if (memory === 'the shared computer') local.setItem('taller-v2-compartida:41', '1');
      else {
        const { setItem } = local;
        local.setItem = (key, value) => {
          if (key.startsWith('taller-v2:41:')) throw new Error('QuotaExceededError');
          setItem(key, value);
        };
      }
      const { page, tab } = await leaving(local);
      expect(page.appProgressSync().state.getState().mode).not.toBe('browser');

      page.reloadLeavingAccount();
      page.boundProgressStorage()?.storage.setItem('taller-learning-v1', 'on the way out');

      expect(keysWithPrefix(tab, 'taller-v2:41:')).toEqual([]);
      expect(local.getItem('taller-v2-cuenta')).toBe('52');
      expect(local.getItem('taller-v2:52:cola')).toBe(QUEUED_NOTE);
      expect(reload).toHaveBeenCalledOnce();
    },
  );

  it('keeps what waits in the browser for its account', async () => {
    const local = createMemoryStorage();
    const { page } = await leaving(local);
    const before = keysWithPrefix(local, 'taller-v2:41:');

    page.reloadLeavingAccount();

    expect(before).not.toEqual([]);
    expect(keysWithPrefix(local, 'taller-v2:41:')).toEqual(before);
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe('what another account left in the memory of the tab', () => {
  it.each(['browser', 'shared'])(
    'goes when this one opens, unless it still waits to be sent (%s mode)',
    async (mode) => {
      const page = await newDocument();
      const local = createMemoryStorage();
      if (mode === 'shared') local.setItem('taller-v2-compartida:41', '1');
      const tab = createMemoryStorage();
      tab.setItem('taller-v2:7:copia', '{}');
      tab.setItem('taller-v2:7:taller-learning-v1', 'a note of theirs');
      tab.setItem('taller-v2:8:cola', QUEUED_NOTE);

      await page.bootProgressSync(41, environmentWith(local, tab));

      expect(keysWithPrefix(tab, 'taller-v2:7:')).toEqual([]);
      expect(keysWithPrefix(tab, 'taller-v2:8:')).toEqual(['taller-v2:8:cola']);
    },
  );
});

describe('the remembered account of the browser', () => {
  it('is the one that booted in browser mode', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();

    await page.bootProgressSync(41, environmentWith(local));

    expect(local.getItem('taller-v2-cuenta')).toBe('41');
  });

  it('is not written again when the browser already remembers it', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();
    local.setItem('taller-v2-cuenta', '41');
    const written = vi.spyOn(local, 'setItem');

    await page.bootProgressSync(41, environmentWith(local));

    expect(written).not.toHaveBeenCalled();
  });

  it('is forgotten when this account keeps nothing here', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();
    local.setItem('taller-v2-cuenta', '41');
    local.setItem('taller-v2-compartida:41', '1');

    await page.bootProgressSync(41, environmentWith(local));

    expect(local.getItem('taller-v2-cuenta')).toBeNull();
  });

  it('is forgotten when the account turns the shared computer on', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();
    await page.bootProgressSync(41, environmentWith(local));

    await page.appProgressSync().enterSharedMode();

    expect(local.getItem('taller-v2-cuenta')).toBeNull();
  });
});

describe('progressStage', () => {
  it('starts in blocked mode, without failing, when reading local storage throws', async () => {
    const page = await newDocument();
    stubWindow(unreadableStorage);
    page.sessionStore.getState().applyUser(account(41));

    await page.progressStage.run();

    expect(page.appProgressSync().state.getState().mode).toBe('blocked');
    expect(page.boundProgressStorage()?.persistence()).toBe('blocked');
  });

  it('never stops the boot when the synchronization cannot be prepared, nor writes the browser', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();
    stubWindow(local);
    page.sessionStore.getState().applyUser(account(41));
    published.fails = true;
    const reported = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(page.progressStage.run()).resolves.toBeUndefined();
    page.boundProgressStorage()?.storage.setItem('taller-learning-v1', 'x');

    expect(reported).toHaveBeenCalledOnce();
    expect(page.boundProgressStorage()?.persistence()).toBe('blocked');
    expect(local.getItem('taller-learning-v1')).toBeNull();
  });

  it('keeps the stores in memory without an account nor a remembered one, saying so', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();
    stubWindow(local);

    await page.progressStage.run();
    page.boundProgressStorage()?.storage.setItem('taller-learning-v1', 'x');

    expect(page.boundProgressStorage()?.persistence()).toBe('blocked');
    expect(local.length).toBe(0);
  });

  it('works on the space of the remembered account when the session does not answer', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();
    local.setItem('taller-v2-cuenta', '41');
    stubWindow(local);

    await page.progressStage.run();
    page.boundProgressStorage()?.storage.setItem('k', 'x');

    expect(page.boundProgressStorage()?.persistence()).toBe('browser');
    expect(local.getItem('taller-v2:41:k')).toBe('x');
  });
});
