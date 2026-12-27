import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import meta from '../../../../../build/curriculum.meta.json';
import { createApiContentSource, type SessionRead } from './api-content-source';
import { COPY_FORMAT, copyOf, type ContentCopy } from './content-copy';
import { ContentLoadError, type ContentFailureKind, type ContentReading } from './content-source';
import { createFakeContentApi, type FakeAnswer, type FetchCall } from './fake-content-api';
import { createFakeCopyStore, type FakeCopyStore } from './fake-copy-store';
import { PORTION_NAMES, type PortionName } from './portions';

// The 17 resources of C2 (spec 016, «Key Entities») and the two of Essentials.
const C2_RESOURCES: Readonly<Record<string, PortionName>> = {
  '/api/exercises?catalog=lab&language=rust': 'lab.rust',
  '/api/exercises?catalog=lab&language=go': 'lab.go',
  '/api/exercises?catalog=quests&language=rust': 'quests.rust',
  '/api/exercises?catalog=quests&language=go': 'quests.go',
  '/api/exercises?catalog=cores&domain=lowlevel': 'cores.lowlevel',
  '/api/exercises?catalog=cores&domain=infra': 'cores.infra',
  '/api/exercises?catalog=cores&domain=play': 'cores.play',
  '/api/exercises?catalog=cores&domain=pc': 'cores.pc',
  '/api/worlds?language=rust': 'campaign.rust',
  '/api/worlds?language=go': 'campaign.go',
  '/api/workshops?domain=lowlevel': 'workshops.lowlevel',
  '/api/workshops?domain=infra': 'workshops.infra',
  '/api/workshops?domain=play': 'workshops.play',
  '/api/workshops?domain=pc': 'workshops.pc',
  '/api/atlas?language=rust': 'atlas.rust',
  '/api/atlas?language=go': 'atlas.go',
  '/api/guide': 'guide',
  '/api/exercises?catalog=essentials&language=rust': 'essentials.rust',
  '/api/exercises?catalog=essentials&language=go': 'essentials.go',
};

const VERSION = meta.documentHash.slice(0, 32);
const NEXT = 'b'.repeat(32);
const OLD = 'a'.repeat(32);
const NOW = new Date('2026-10-28T15:00:00.000Z');
const COPY_DATE = '2026-10-07T18:00:00.000Z';
const BUDGET_MS = 20_000;

function realPortion(name: PortionName): unknown {
  const [group = '', slice] = name.split('.');
  const value = (curriculum as Record<string, unknown>)[group];
  return slice === undefined ? value : (value as Record<string, unknown>)[slice];
}

function etagOf(name: PortionName): string {
  return `"${(meta.portions as Record<string, string>)[name]?.slice(0, 32)}"`;
}

function nameOf(call: FetchCall): PortionName {
  const name = C2_RESOURCES[call.path];
  if (name === undefined) throw new Error(`not a resource of C2: ${call.path}`);
  return name;
}

function served(name: PortionName, version = VERSION): FakeAnswer {
  return {
    status: 200,
    body: JSON.stringify(realPortion(name)),
    headers: { ETag: etagOf(name), 'Content-Version': version, 'Content-Type': 'application/json' },
  };
}

function notModified(name: PortionName, version = VERSION): FakeAnswer {
  return { status: 304, headers: { ETag: etagOf(name), 'Content-Version': version } };
}

function storedCopy(version = OLD): Record<string, unknown> {
  return {
    format: COPY_FORMAT,
    version,
    confirmedAt: COPY_DATE,
    portions: Object.fromEntries(
      PORTION_NAMES.map((name) => [name, { etag: etagOf(name), data: realPortion(name) }]),
    ),
  };
}

function storedCopyOf(version: string): ContentCopy {
  return storedCopy(version) as unknown as ContentCopy;
}

interface SetupOptions {
  readonly sessions?: readonly SessionRead[];
  readonly answer?: (name: PortionName, call: FetchCall, count: number) => FakeAnswer;
  readonly copies?: FakeCopyStore;
  readonly mayUseCopy?: boolean;
  readonly remainingMs?: () => number;
}

function setup(options: SetupOptions = {}) {
  const sessions = options.sessions ?? [{ kind: 'ready', contentVersion: VERSION }];
  let sessionReads = 0;
  const readSession = vi.fn(async (): Promise<SessionRead> => {
    const read = sessions[Math.min(sessionReads, sessions.length - 1)];
    sessionReads += 1;
    if (read === undefined) throw new Error('no session read');
    return read;
  });
  const requestAccess = vi.fn(async () => {});
  const api = createFakeContentApi((call, count) =>
    (options.answer ?? ((name) => served(name)))(nameOf(call), call, count),
  );
  const copies = options.copies ?? createFakeCopyStore();
  const source = createApiContentSource({
    fetch: api.fetch,
    readSession,
    requestAccess,
    copies,
    mayUseCopy: () => options.mayUseCopy ?? true,
    remainingMs: options.remainingMs ?? (() => BUDGET_MS),
    now: () => NOW,
  });
  const read = (signal = new AbortController().signal) => source.read(PORTION_NAMES, { signal });
  return { api, copies, readSession, requestAccess, read };
}

async function failureOf(promise: Promise<unknown>): Promise<ContentLoadError> {
  const error = await promise.then(
    () => undefined,
    (rejection: unknown) => rejection,
  );
  expect(error).toBeInstanceOf(ContentLoadError);
  return error as ContentLoadError;
}

function dataOf(reading: ContentReading, name: PortionName): unknown {
  return reading.portions.find((portion) => portion.name === name)?.data;
}

describe('the content source of the API', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks every content resource once, same origin and without the headers of a change', async () => {
    const { api, read } = setup();
    await read();
    expect(api.calls.map((call) => call.path).sort()).toEqual(Object.keys(C2_RESOURCES).sort());
    for (const call of api.calls) {
      expect(call.credentials).toBe('same-origin');
      expect(call.cache).toBe('no-store');
      expect(call.headers['Accept']).toBe('application/json');
      expect(Object.keys(call.headers)).not.toContain('X-XSRF-TOKEN');
      expect(Object.keys(call.headers)).not.toContain('X-Taller-User');
      expect(Object.keys(call.headers)).not.toContain('If-None-Match');
    }
  });

  it('hands a server reading with one version, the ETag of each portion and the time of the answer', async () => {
    const { read } = setup();
    const reading = await read();
    expect(reading.origin).toBe('server');
    expect(reading.version).toBe(VERSION);
    expect(reading.confirmedAt).toBe(NOW.toISOString());
    expect(reading.portions).toHaveLength(19);
    expect(dataOf(reading, 'guide')).toEqual(realPortion('guide'));
    expect(reading.portions.find((portion) => portion.name === 'atlas.go')?.etag).toBe(
      etagOf('atlas.go'),
    );
  });

  it('clears the stored copy before it hands a server reading of another version', async () => {
    const copies = createFakeCopyStore(storedCopy(OLD));
    const { read } = setup({ copies });
    await read();
    expect(copies.events).toEqual(['read', 'read', 'clear']);
    expect(copies.stored()).toBeNull();
  });

  it('still hands the server reading when the store cannot clear the copy', async () => {
    const copies = createFakeCopyStore(storedCopy(OLD), { clear: true });
    const { read } = setup({ copies });
    expect((await read()).origin).toBe('server');
  });

  it('with a copy in the version of the session asks no portion and hands the copy, confirmed now', async () => {
    const { api, read } = setup({ copies: createFakeCopyStore(storedCopy(VERSION)) });
    const reading = await read();
    expect(api.calls).toHaveLength(0);
    expect(reading.origin).toBe('confirmed-copy');
    expect(reading.confirmedAt).toBe(NOW.toISOString());
    expect(dataOf(reading, 'lab.rust')).toEqual(realPortion('lab.rust'));
  });

  it('with a copy of another version sends each ETag: a 304 takes the copy and a 200 the body', async () => {
    const changedGuide = { ...(realPortion('guide') as Record<string, unknown>), changed: true };
    const { api, read } = setup({
      copies: createFakeCopyStore(storedCopy(OLD)),
      answer: (name) =>
        name === 'guide'
          ? {
              status: 200,
              body: JSON.stringify(changedGuide),
              headers: { ETag: '"new-guide"', 'Content-Version': VERSION },
            }
          : notModified(name),
    });
    const reading = await read();
    expect(api.calls.map((call) => call.headers['If-None-Match']).sort()).toEqual(
      PORTION_NAMES.map(etagOf).sort(),
    );
    expect(dataOf(reading, 'guide')).toEqual(changedGuide);
    expect(dataOf(reading, 'lab.go')).toEqual(realPortion('lab.go'));
    expect(reading.portions.find((portion) => portion.name === 'guide')?.etag).toBe('"new-guide"');
    expect(reading.portions.find((portion) => portion.name === 'lab.go')?.etag).toBe(
      etagOf('lab.go'),
    );
  });

  it('gives up at once when the attempt is over before the round starts', async () => {
    const { read } = setup({ answer: () => 'hang' });
    expect((await failureOf(read(AbortSignal.abort()))).kind).toBe('timeout');
  });

  it('sends the ETag it received last, not the one of the stored copy', async () => {
    const { api, read } = setup({
      copies: createFakeCopyStore(storedCopy(OLD)),
      mayUseCopy: false,
      answer: (name, _call, count) => {
        if (name === 'lab.go' && count === 1) return { status: 500, body: '{}' };
        if (name !== 'guide') return served(name);
        return {
          status: 200,
          body: JSON.stringify(realPortion('guide')),
          headers: { ETag: '"received"', 'Content-Version': VERSION },
        };
      },
    });
    await failureOf(read());
    await read();
    const guide = api.calls.filter((call) => call.path === '/api/guide');
    expect(guide.map((call) => call.headers['If-None-Match'])).toEqual([
      etagOf('guide'),
      '"received"',
    ]);
  });

  it('fails with status for a 304 of a portion that the copy does not have', async () => {
    const { read } = setup({
      answer: (name) => (name === 'atlas.rust' ? notModified(name) : served(name)),
    });
    expect((await failureOf(read())).kind).toBe('status');
  });

  it('keeps a weak ETag as it came and sends it back as it is', async () => {
    const weak = (name: PortionName): FakeAnswer => ({
      status: 200,
      body: JSON.stringify(realPortion(name)),
      headers: { ETag: `W/${etagOf(name)}`, 'Content-Version': OLD },
    });
    const first = setup({ sessions: [{ kind: 'ready', contentVersion: OLD }], answer: weak });
    const reading = await first.read();
    expect(reading.portions.find((portion) => portion.name === 'guide')?.etag).toBe(
      `W/${etagOf('guide')}`,
    );
    const copies = createFakeCopyStore({
      format: COPY_FORMAT,
      version: OLD,
      confirmedAt: COPY_DATE,
      portions: Object.fromEntries(
        reading.portions.map((p) => [p.name, { etag: p.etag, data: p.data }]),
      ),
    });
    const second = setup({ copies, answer: (name) => notModified(name) });
    await second.read();
    expect(
      second.api.calls.find((call) => call.path === '/api/guide')?.headers['If-None-Match'],
    ).toBe(`W/${etagOf('guide')}`);
  });

  it('repeats the session and the round when a Content-Version differs, and publishes one version', async () => {
    const { api, readSession, read } = setup({
      sessions: [
        { kind: 'ready', contentVersion: VERSION },
        { kind: 'ready', contentVersion: NEXT },
      ],
      answer: (name) => served(name, NEXT),
    });
    const reading = await read();
    expect(readSession).toHaveBeenCalledTimes(2);
    expect(api.calls).toHaveLength(38);
    expect(
      api.calls
        .slice(19)
        .map((call) => call.headers['If-None-Match'])
        .sort(),
    ).toEqual(PORTION_NAMES.map(etagOf).sort());
    expect(reading.version).toBe(NEXT);
    expect(reading.portions.every((portion) => portion.version === NEXT)).toBe(true);
  });

  it('gives up after three rounds of a moving version: version, or the copy', async () => {
    const moving = {
      sessions: [{ kind: 'ready', contentVersion: VERSION }] as const,
      answer: (name: PortionName) => served(name, NEXT),
    };
    const withoutCopy = setup(moving);
    expect((await failureOf(withoutCopy.read())).kind).toBe('version');
    expect(withoutCopy.readSession).toHaveBeenCalledTimes(3);
    expect(withoutCopy.api.calls).toHaveLength(57);
    const withCopy = setup({ ...moving, copies: createFakeCopyStore(storedCopy(OLD)) });
    expect((await withCopy.read()).origin).toBe('offline-copy');
  });

  it('waits a Retry-After that fits and repeats only that request', async () => {
    const { api, read } = setup({
      answer: (name, _call, count) =>
        name === 'guide' && count === 1
          ? { status: 429, body: '{}', headers: { 'Retry-After': '2' } }
          : served(name),
    });
    let reading: ContentReading | undefined;
    void read().then((value) => {
      reading = value;
    });
    await vi.advanceTimersByTimeAsync(1_999);
    expect(reading).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(reading?.origin).toBe('server');
    expect(api.calls).toHaveLength(20);
  });

  it('waits a second at least, even when the server says Retry-After: 0', async () => {
    const { api, read } = setup({
      answer: (name, _call, count) =>
        name === 'guide' && count === 1
          ? { status: 429, body: '{}', headers: { 'Retry-After': '0' } }
          : served(name),
    });
    const reading = read();
    await vi.advanceTimersByTimeAsync(999);
    expect(api.calls).toHaveLength(19);
    await vi.advanceTimersByTimeAsync(1);
    expect((await reading).origin).toBe('server');
    expect(api.calls).toHaveLength(20);
  });

  it('does not use a copy that was forgotten while the session was read again (FR-021)', async () => {
    const forgotten = storedCopy(OLD);
    for (const [name, portion] of Object.entries(forgotten.portions as Record<string, object>))
      Object.assign(portion, { etag: `"copy-${name}"` });
    const copies = createFakeCopyStore(forgotten);
    const { api, requestAccess, read } = setup({
      copies,
      answer: (name, _call, count) => {
        if (name !== 'guide') return count === 1 ? served(name) : 'network-error';
        return count === 1 ? { status: 401, body: '{}' } : served(name);
      },
    });
    requestAccess.mockImplementation(async () => {
      await copies.clear();
    });
    expect((await failureOf(read())).kind).toBe('network');
    const validators = api.calls.slice(19).map((call) => call.headers['If-None-Match']);
    expect(validators).toHaveLength(19);
    expect(validators.filter((etag) => etag?.startsWith('"copy-'))).toEqual([]);
  });

  it('keeps what a failed attempt received, to send it as validators in the next one', async () => {
    const { api, read } = setup({
      answer: (name, _call, count) => {
        if (count === 1) return name === 'guide' ? 'network-error' : served(name);
        return name === 'guide' ? served(name) : notModified(name);
      },
    });
    expect((await failureOf(read())).kind).toBe('network');
    const reading = await read();
    expect(reading.origin).toBe('server');
    expect(dataOf(reading, 'lab.go')).toEqual(realPortion('lab.go'));
    const second = api.calls.slice(19);
    expect(second.find((call) => call.path === '/api/guide')?.headers['If-None-Match']).toBe(
      undefined,
    );
    expect(second.filter((call) => call.headers['If-None-Match'] !== undefined)).toHaveLength(18);
  });

  it('never publishes what it keeps in memory unless the server confirms it', async () => {
    const { read } = setup({
      answer: (name, _call, count) =>
        count === 1 && name !== 'guide' ? served(name) : 'network-error',
    });
    expect((await failureOf(read())).kind).toBe('network');
    expect((await failureOf(read())).kind).toBe('network');
  });

  it('fails at once with status when the Retry-After does not fit, like the 60 s of content_not_imported', async () => {
    const { api, read } = setup({
      remainingMs: () => 12_000,
      answer: (name) =>
        name === 'lab.rust'
          ? { status: 503, body: '{}', headers: { 'Retry-After': '60' } }
          : served(name),
    });
    expect((await failureOf(read())).kind).toBe('status');
    expect(api.calls).toHaveLength(19);
  });

  it('fails at once with status when a portion answers a 429 whose Retry-After does not fit', async () => {
    const { api, read } = setup({
      remainingMs: () => 12_000,
      answer: (name, _call, count) =>
        name === 'guide' && count === 1
          ? { status: 429, body: '{}', headers: { 'Retry-After': '60' } }
          : served(name),
    });
    expect((await failureOf(read())).kind).toBe('status');
    expect(api.calls).toHaveLength(19);
  });

  it('says that the stored copy was of another format, also when the first attempt fails', async () => {
    const copies = createFakeCopyStore({ format: 1 });
    const { read } = setup({
      copies,
      answer: (name, _call, count) =>
        name === 'guide' && count === 1 ? { status: 500, body: '{}' } : served(name),
    });

    await failureOf(read());

    expect((await read()).replacedOtherFormat).toBe(true);
  });

  it('says nothing of the format when there was no copy, or when it was damaged', async () => {
    expect((await setup().read()).replacedOtherFormat).toBe(false);
    const copies = createFakeCopyStore({ format: COPY_FORMAT });
    expect((await setup({ copies }).read()).replacedOtherFormat).toBe(false);
  });

  it('asks for the access once on a 401, then repeats the session and the round', async () => {
    const { api, readSession, requestAccess, read } = setup({
      answer: (name, _call, count) =>
        name === 'guide' && count === 1 ? { status: 401, body: '{}' } : served(name),
    });
    expect((await read()).origin).toBe('server');
    expect(requestAccess).toHaveBeenCalledOnce();
    expect(readSession).toHaveBeenCalledTimes(2);
    expect(api.calls).toHaveLength(38);
  });

  it('fails with status on a second 401 in the same attempt', async () => {
    const { requestAccess, read } = setup({
      answer: (name) => (name === 'guide' ? { status: 401, body: '{}' } : served(name)),
    });
    const failure = await failureOf(read());
    expect(failure.kind).toBe('status');
    expect(requestAccess).toHaveBeenCalledOnce();
  });

  it('fails with access on a 403 and never uses the copy', async () => {
    const { read } = setup({
      copies: createFakeCopyStore(storedCopy(OLD)),
      answer: (name) => (name === 'guide' ? { status: 403, body: '{}' } : served(name)),
    });
    expect((await failureOf(read())).kind).toBe('access');
  });

  it('asks no portion while the session has no content (contentVersion: null)', async () => {
    const { api, read } = setup({ sessions: [{ kind: 'ready', contentVersion: null }] });
    expect((await failureOf(read())).kind).toBe('status');
    expect(api.calls).toHaveLength(0);
  });

  const modes: readonly {
    readonly mode: string;
    readonly kind: ContentFailureKind;
    readonly sessions?: readonly SessionRead[];
    readonly answer?: (name: PortionName) => FakeAnswer;
  }[] = [
    {
      mode: 'the session does not answer',
      kind: 'network',
      sessions: [{ kind: 'unreachable', failure: 'network' }],
    },
    {
      mode: 'the session outlasts the budget',
      kind: 'timeout',
      sessions: [{ kind: 'unreachable', failure: 'timeout' }],
    },
    {
      mode: 'a 429 of the session does not fit',
      kind: 'status',
      sessions: [{ kind: 'unreachable', failure: 'status' }],
    },
    {
      mode: 'nothing was imported',
      kind: 'status',
      sessions: [{ kind: 'ready', contentVersion: null }],
    },
    {
      mode: 'a portion does not arrive',
      kind: 'network',
      answer: (name) => (name === 'atlas.go' ? 'network-error' : served(name)),
    },
    {
      mode: 'a portion answers 500',
      kind: 'status',
      answer: (name) => (name === 'guide' ? { status: 500, body: '' } : served(name)),
    },
    {
      mode: 'a 503 does not fit',
      kind: 'status',
      answer: (name) =>
        name === 'guide'
          ? { status: 503, body: '{}', headers: { 'Retry-After': '60' } }
          : served(name),
    },
    {
      mode: 'a body is not JSON',
      kind: 'body',
      answer: (name) =>
        name === 'guide'
          ? { status: 200, body: '<html>', headers: { ETag: '"x"', 'Content-Version': VERSION } }
          : served(name),
    },
    {
      mode: 'a portion has another shape',
      kind: 'shape',
      answer: (name) =>
        name === 'quests.rust'
          ? { status: 200, body: '{}', headers: { ETag: '"x"', 'Content-Version': VERSION } }
          : served(name),
    },
  ];

  it.each(modes)('without the server ($mode) hands the copy with its own date', async (mode) => {
    const { read } = setup({ ...mode, copies: createFakeCopyStore(storedCopy(OLD)) });
    const reading = await read();
    expect(reading.origin).toBe('offline-copy');
    expect(reading.version).toBe(OLD);
    expect(reading.confirmedAt).toBe(COPY_DATE);
  });

  it.each(modes)('without the server ($mode) and without a copy fails with $kind', async (mode) => {
    const { read } = setup(mode);
    expect((await failureOf(read())).kind).toBe(mode.kind);
  });

  it('does not use the copy without the server when the URL brought a token', async () => {
    const { read } = setup({
      sessions: [{ kind: 'unreachable', failure: 'network' }],
      copies: createFakeCopyStore(storedCopy(OLD)),
      mayUseCopy: false,
    });
    expect((await failureOf(read())).kind).toBe('network');
  });

  it('discards and clears a stored copy that is not usable', async () => {
    const copies = createFakeCopyStore({ ...storedCopy(OLD), format: 0 });
    const { read } = setup({ sessions: [{ kind: 'unreachable', failure: 'network' }], copies });
    expect((await failureOf(read())).kind).toBe('network');
    expect(copies.events).toEqual(['read', 'clear']);
  });

  it('waits a 503 that fits, like the 5 s of maintenance (FR-009)', async () => {
    const { api, read } = setup({
      answer: (name, _call, count) =>
        name === 'guide' && count === 1
          ? { status: 503, body: '{}', headers: { 'Retry-After': '5' } }
          : served(name),
    });
    const reading = read();
    await vi.advanceTimersByTimeAsync(5_000);
    expect((await reading).origin).toBe('server');
    expect(api.calls).toHaveLength(20);
  });

  const unauthorized: FakeAnswer = { status: 401, body: '{}' };
  const forbidden: FakeAnswer = { status: 403, body: '{}' };

  // lab.rust is asked before guide, so arriving first is never what decides.
  it.each<[string, FakeAnswer, FakeAnswer, string]>([
    ['a 401 beats a 403', forbidden, unauthorized, 'server'],
    ['a 401 beats a failure', 'network-error', unauthorized, 'server'],
    ['a 403 beats a failure', 'network-error', forbidden, 'access'],
    ['a failure beats another version', served('lab.rust', NEXT), 'network-error', 'network'],
  ])('in one round %s', async (_case, labRust, guide, expected) => {
    const { read } = setup({
      answer: (name, _call, count) => {
        if (count > 1) return served(name);
        if (name === 'lab.rust') return labRust;
        return name === 'guide' ? guide : served(name);
      },
    });
    const outcome = await read().then(
      (reading) => reading.origin,
      (error: ContentLoadError) => error.kind,
    );
    expect(outcome).toBe(expected);
  });

  it('hands the server reading only once the old copy is gone (FR-016)', async () => {
    const copies = createFakeCopyStore(storedCopy(OLD));
    const clear = copies.clear.bind(copies);
    let release = (): void => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    copies.clear = () => released.then(clear);
    let reading: ContentReading | undefined;
    const pending = setup({ copies })
      .read()
      .then((value) => {
        reading = value;
      });
    await vi.advanceTimersByTimeAsync(0);
    expect(reading).toBeUndefined();
    release();
    await pending;
    expect(reading?.origin).toBe('server');
  });

  describe('the mark of the copy', () => {
    async function publishAndSave(
      reading: ContentReading,
      copies: FakeCopyStore,
    ): Promise<boolean> {
      return copies.write(copyOf(reading), reading.copyMark);
    }

    it('lets the copy of a server reading be saved', async () => {
      const copies = createFakeCopyStore(storedCopy(OLD));
      const reading = await setup({ copies }).read();
      expect(await publishAndSave(reading, copies)).toBe(true);
      expect(copies.stored()).toMatchObject({ version: VERSION });
    });

    it('lets a confirmed copy be saved again with its new date (FR-015)', async () => {
      const copies = createFakeCopyStore(storedCopy(VERSION));
      const reading = await setup({ copies }).read();
      expect(await publishAndSave(reading, copies)).toBe(true);
      expect(copies.stored()).toMatchObject({ confirmedAt: NOW.toISOString() });
    });

    it('does not bring back a confirmed copy that another tab cleared (FR-021)', async () => {
      const copies = createFakeCopyStore(storedCopy(VERSION));
      const reading = await setup({ copies }).read();
      await copies.clear();
      expect(await publishAndSave(reading, copies)).toBe(false);
      expect(copies.stored()).toBeNull();
    });

    it('takes the mark before the session, so a clear during that read is seen', async () => {
      const copies = createFakeCopyStore(storedCopy(VERSION));
      const { readSession, read } = setup({ copies });
      readSession.mockImplementation(async () => {
        await copies.clear();
        return { kind: 'ready', contentVersion: VERSION };
      });
      expect(await publishAndSave(await read(), copies)).toBe(false);
    });

    it('does not save what was still arriving when another tab signed out', async () => {
      const copies = createFakeCopyStore(storedCopy(OLD));
      const { read } = setup({
        copies,
        answer: (name) => {
          if (name === 'guide') void copies.clear();
          return served(name);
        },
      });
      const reading = await read();
      expect(await publishAndSave(reading, copies)).toBe(false);
      expect(copies.stored()).toBeNull();
    });

    it('saves it when the other tab cleared to publish the same version (FR-022)', async () => {
      const copies = createFakeCopyStore(storedCopy(OLD));
      const { read } = setup({
        copies,
        answer: (name) => {
          if (name === 'guide') {
            void copies.clear().then((mark) => copies.write(storedCopyOf(VERSION), mark));
          }
          return served(name);
        },
      });
      const reading = await read();
      expect(await publishAndSave(reading, copies)).toBe(true);
      expect(copies.stored()).toMatchObject({ confirmedAt: NOW.toISOString() });
    });

    it('takes the mark that the discard of an unusable copy leaves', async () => {
      const copies = createFakeCopyStore({ ...storedCopy(OLD), format: 0 });
      const reading = await setup({ copies }).read();
      expect(await publishAndSave(reading, copies)).toBe(true);
    });
  });

  it.each([
    ['a 200 without ETag', { status: 200, headers: { 'Content-Version': VERSION } }],
    ['a 200 without Content-Version', { status: 200, headers: { ETag: '"x"' } }],
    ['a 304 without Content-Version', { status: 304, headers: { ETag: '"x"' } }],
  ])('fails with body for %s', async (_case, reply) => {
    const { read } = setup({
      copies: createFakeCopyStore(storedCopy(OLD)),
      mayUseCopy: false,
      answer: (name) =>
        name === 'guide'
          ? { ...reply, body: reply.status === 200 ? JSON.stringify(realPortion(name)) : '' }
          : served(name),
    });
    expect((await failureOf(read())).kind).toBe('body');
  });

  describe.each([
    ['401', { status: 401, body: '{}' }],
    ['403', { status: 403, body: '{}' }],
  ])('a %s while another portion hangs', (status, reply) => {
    it('cuts the round without waiting for it', async () => {
      const { api, requestAccess, read } = setup({
        answer: (name, _call, count) => {
          if (name === 'guide' && count === 1) return reply;
          return name === 'lab.rust' && count === 1 ? 'hang' : served(name);
        },
      });
      const controller = new AbortController();
      const outcome = read(controller.signal).then(
        (reading) => reading.origin,
        (error: ContentLoadError) => error.kind,
      );
      await vi.advanceTimersByTimeAsync(0);
      expect(await outcome).toBe(status === '401' ? 'server' : 'access');
      expect(requestAccess).toHaveBeenCalledTimes(status === '401' ? 1 : 0);
      expect(api.calls.find((call) => call.path.includes('catalog=lab'))?.signal?.aborted).toBe(
        true,
      );
      expect(controller.signal.aborted).toBe(false);
    });
  });

  it('cuts a Retry-After wait too when another portion answers 403', async () => {
    const { api, read } = setup({
      answer: (name) => {
        if (name === 'guide') return { status: 403, body: '{}' };
        return name === 'lab.rust'
          ? { status: 429, body: '{}', headers: { 'Retry-After': '15' } }
          : served(name);
      },
    });
    const failure = failureOf(read());
    await vi.advanceTimersByTimeAsync(0);
    expect((await failure).kind).toBe('access');
    expect(
      api.calls.filter((call) => call.path.includes('catalog=lab&language=rust')),
    ).toHaveLength(1);
  });

  it('fails with timeout when the attempt aborts a request that hangs', async () => {
    const controller = new AbortController();
    const { read } = setup({ answer: (name) => (name === 'guide' ? 'hang' : served(name)) });
    const failure = failureOf(read(controller.signal));
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    expect((await failure).kind).toBe('timeout');
  });
});
