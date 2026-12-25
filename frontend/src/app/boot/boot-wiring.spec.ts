// @vitest-environment jsdom
// The real stages, wired as main.tsx imports them, against a fake server and a fake IndexedDB.
import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../build/curriculum.json';
import { createFakeIndexedDb, type FakeIndexedDb } from '../../shared/api/content/fake-indexed-db';
import { reloadDocument } from '../../shared/lib/reload-document';

vi.mock('../../shared/lib/reload-document', () => ({ reloadDocument: vi.fn() }));

const ANA = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
} as const;
const VERSION = 'v1';

type Reply = Response | 'hang' | 'down';

interface Server {
  session(): Reply | Promise<Reply>;
  portion(path: string): Reply;
}

function json(body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function sessionReply(user: unknown = ANA): Response {
  return json({
    user,
    features: { passwordReset: false, registration: false },
    contentVersion: VERSION,
    catalogs: [],
  });
}

let database: FakeIndexedDb;
let server: Server;
let portionPaths: Record<string, string>;

function portionData(path: string): unknown {
  const name = Object.keys(portionPaths).find((key) => portionPaths[key] === path) ?? '';
  const [group = '', slice] = name.split('.');
  const value = (curriculum as Record<string, unknown>)[group];
  return slice === undefined ? value : (value as Record<string, unknown>)[slice];
}

const servedPortion = (path: string): Response =>
  json(portionData(path), { ETag: `"${path}"`, 'Content-Version': VERSION });

async function fakeFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (input === '/api/auth/logout') return new Response(null, { status: 204 });
  const reply = input === '/api/session' ? await server.session() : server.portion(input);
  if (reply === 'down') throw new TypeError('Failed to fetch');
  if (reply !== 'hang') return reply;
  return new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
  });
}

let documentListeners: [string, EventListenerOrEventListenerObject][] = [];

let documentChannels: BroadcastChannel[] = [];

// jsdom keeps one window for the whole file: a new document takes the listeners of the last one away.
function leaveDocument(): void {
  for (const channel of documentChannels) channel.close();
  documentChannels = [];
  for (const [type, listener] of documentListeners) window.removeEventListener(type, listener);
  documentListeners = [];
}

// A new document: fresh modules over the same browser storage.
async function loadBoot() {
  leaveDocument();
  vi.resetModules();
  document.body.innerHTML =
    '<div id="account-entry"></div><div id="account-status"></div><div id="session-status"></div>' +
    '<div id="content-copy-notice"></div><div id="sync-notices"></div><main id="main"></main>' +
    '<div id="account-root"></div>';
  portionPaths = (await import('../../shared/api/content/portion-resources')).PORTION_RESOURCES;
  const account = await import('./account-stages');
  const { contentGate } = await import('./content-stage');
  const { accessRequests } = await import('../../features/sign-in');
  return { ...account, contentGate, accessRequests };
}

const textOf = (id: string): string => document.getElementById(id)?.textContent ?? '';
const failure = (): string | null =>
  document.querySelector('[data-content-gate="failed"]')?.getAttribute('data-failure') ?? null;
const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('the boot wiring', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    database = createFakeIndexedDb();
    server = { session: () => sessionReply(), portion: servedPortion };
    vi.stubGlobal('indexedDB', database.factory);
    vi.stubGlobal('fetch', fakeFetch);
    vi.mocked(reloadDocument).mockClear();
    document.cookie = 'XSRF-TOKEN=abc';
    vi.stubGlobal(
      'BroadcastChannel',
      class extends window.BroadcastChannel {
        constructor(name: string) {
          super(name);
          documentChannels.push(this);
        }
      },
    );
    const listen = window.addEventListener.bind(window);
    vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
      documentListeners.push([type, listener]);
      listen(type, listener, options);
    });
  });

  afterEach(() => {
    leaveDocument();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('says it is connecting at 400 ms, for up to 20 s', async () => {
    server.session = () => 'hang';
    const { sessionStage } = await loadBoot();
    let finished = false;
    void sessionStage.run().then(() => {
      finished = true;
    });
    await advance(399);
    expect(textOf('session-status')).toBe('');
    await advance(1);
    expect(textOf('session-status')).toBe('Conectando con el taller…');
    await advance(19_599);
    expect(finished).toBe(false);
    await advance(1);
    expect(finished).toBe(true);
    expect(textOf('session-status')).toBe('');
  });

  it('says it is loading at 400 ms and gives up at the 20 s of the whole attempt', async () => {
    server.portion = () => 'hang';
    const { sessionStage, contentGate } = await loadBoot();
    await sessionStage.run();
    void contentGate.run();
    await advance(399);
    expect(textOf('main')).toBe('');
    await advance(1);
    expect(textOf('main')).toBe('Cargando el contenido del taller…');
    await advance(19_599);
    expect(failure()).toBeNull();
    await advance(1);
    expect(failure()).toBe('timeout');
  });

  it('asks a sign-in as a page on a 401, and then gives the attempt 20 s again', async () => {
    server.session = () =>
      new Promise((resolve) => setTimeout(() => resolve(sessionReply()), 18_000));
    server.portion = () => new Response('', { status: 401 });
    const { sessionStage, contentGate, accessRequests } = await loadBoot();
    void sessionStage.run().then(() => contentGate.run());
    await advance(18_000);
    await vi.waitFor(() =>
      expect(accessRequests.current()).toMatchObject({ presentation: 'page', reason: 'expired' }),
    );
    await advance(120_000);
    expect(failure()).toBeNull();
    server.session = () => sessionReply();
    server.portion = () => 'hang';
    accessRequests.finish(ANA);
    await advance(19_999);
    expect(failure()).toBeNull();
    await advance(1);
    expect(failure()).toBe('timeout');
  });

  async function bootAndKeepACopy(): Promise<void> {
    const { sessionStage, contentGate } = await loadBoot();
    const saved = new Promise((resolve) =>
      window.addEventListener('taller:content-copy-saved', resolve, { once: true }),
    );
    await sessionStage.run();
    void contentGate.run();
    await advance(100);
    await saved;
    // React mounts «Tu cuenta», and its listener of links, after the stage is done.
    await vi.waitFor(() => expect(documentListeners.map(([type]) => type)).toContain('hashchange'));
  }

  it('dates the copy again when the session confirms its version (FR-015)', async () => {
    await bootAndKeepACopy();
    const dateOfCopy = () =>
      (database.records.get('ultima') as { confirmedAt: string }).confirmedAt;
    const first = Date.parse(dateOfCopy());
    await advance(60_000);
    await bootAndKeepACopy();
    expect(Date.parse(dateOfCopy()) - first).toBeGreaterThanOrEqual(60_000);
  });

  it('reloads when the access link was already there as the copy is published', async () => {
    await bootAndKeepACopy();
    server.session = () => 'down';
    const { sessionStage, contentGate } = await loadBoot();
    await sessionStage.run();
    window.history.replaceState(null, '', '#invitacion=k3J8');
    await contentGate.run();
    await vi.waitFor(() => expect(reloadDocument).toHaveBeenCalled());
  });

  it('reloads for an access link opened while the copy is in use without the server', async () => {
    await bootAndKeepACopy();
    server.session = () => 'down';
    const { sessionStage, contentGate } = await loadBoot();
    await sessionStage.run();
    void contentGate.run();
    await advance(100);
    expect(textOf('content-copy-notice')).toContain('la copia que guardó este navegador');
    expect(reloadDocument).not.toHaveBeenCalled();
    window.location.hash = '#invitacion=k3J8';
    await advance(100);
    expect(reloadDocument).toHaveBeenCalled();
  });

  it('mounts the account root over the saved copy, for what the synchronization says later', async () => {
    await bootAndKeepACopy();
    server.session = () => 'down';
    const { sessionStage, contentGate } = await loadBoot();
    await sessionStage.run();
    void contentGate.run();
    await advance(100);
    const { appProgressSync } = await import('../progress-sync/app-progress-sync');

    appProgressSync().state.setState({ status: 'offline' });

    await vi.waitFor(() => expect(textOf('account-status')).toBe('Sin conexión con el taller'));
    expect(textOf('account-entry')).toBe('');
  });

  it('forgets the copy when the learner leaves from the privacy notice', async () => {
    await bootAndKeepACopy();
    const kept = [...database.records.values()];
    server.session = () => sessionReply({ ...ANA, privacyAccepted: false });
    const { sessionStage } = await loadBoot();
    void sessionStage.run();
    const leave = await vi.waitFor(() => {
      const found = [...document.querySelectorAll('button')].find(
        (button) => button.textContent === 'Salir',
      );
      if (!found) throw new Error('no «Salir» yet');
      return found;
    });
    expect([...database.records.values()]).toEqual(kept);
    fireEvent.click(leave);
    await vi.waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
    expect([...database.records.values()]).not.toEqual(expect.arrayContaining(kept));
  });
});
