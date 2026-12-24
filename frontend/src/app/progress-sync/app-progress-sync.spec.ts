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

describe('progressStage', () => {
  it('starts in blocked mode, without failing, when reading local storage throws', async () => {
    const page = await newDocument();
    stubWindow(unreadableStorage);
    page.sessionStore.getState().applyUser(account(41));

    await page.progressStage.run();

    expect(page.appProgressSync().state.getState().mode).toBe('blocked');
    expect(page.boundProgressStorage()?.persistence()).toBe('blocked');
  });

  it('never stops the boot when the synchronization cannot be prepared', async () => {
    const page = await newDocument();
    page.sessionStore.getState().applyUser(account(41));
    published.fails = true;
    const reported = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(page.progressStage.run()).resolves.toBeUndefined();
    expect(reported).toHaveBeenCalledOnce();
  });

  it('does nothing without an account', async () => {
    const page = await newDocument();

    await page.progressStage.run();

    expect(page.boundProgressStorage()).toBeNull();
  });
});
