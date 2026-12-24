import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage, type EnumerableStorage } from '../../features/progress-sync';
import { browserEnvironment, chooseMode } from './app-progress-sync';

const published = vi.hoisted(() => ({ fails: false }));

vi.mock('../content/content', () => ({
  getContent: () => {
    if (published.fails) throw new Error('not published');
    return {
      lab: {},
      quests: {},
      cores: {},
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

function stubWindow(localStorage: EnumerableStorage): void {
  vi.stubGlobal('window', {
    localStorage,
    fetch: () => Promise.reject(new TypeError('offline')),
    setTimeout: () => 1,
    clearTimeout: () => undefined,
    addEventListener: () => undefined,
  });
  vi.stubGlobal('document', { cookie: '', addEventListener: () => undefined });
}

// The engine, the session and the storage binding are one per document: each test loads its own.
async function newDocument() {
  vi.resetModules();
  return {
    ...(await import('./app-progress-sync')),
    ...(await import('./progress-stage')),
    ...(await import('../../entities/session')),
    ...(await import('../../shared/lib/progress-storage')),
  };
}

function environmentWith(local: EnumerableStorage | null) {
  return { localStorage: () => local, listen: () => undefined, now: () => 0 };
}

const account = (id: number) => ({ id }) as never;

beforeEach(() => {
  published.fails = false;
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

describe('the remembered account of the browser', () => {
  it('is the one that booted in browser mode', async () => {
    const page = await newDocument();
    const local = createMemoryStorage();

    await page.bootProgressSync(41, environmentWith(local));

    expect(local.getItem('taller-v2-cuenta')).toBe('41');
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
