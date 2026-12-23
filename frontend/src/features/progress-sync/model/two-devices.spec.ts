import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient, type FetchLike } from '../../../shared/api/http';
import { createSyncTransport, type SyncEnvelope } from '../api/sync-transport';
import { createProgressSync } from './create-progress-sync';
import { CONTENT_VERSION } from './progress-context.fixture';
import type { ProgressSnapshot } from './progress-snapshot';
import { bootOptions, countingFill, fakeScheduler, fakeStores } from './progress-sync.fixture';
import { connectTo, createSyncServer, type SyncServer } from './sync-server.fixture';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
type Device = Awaited<ReturnType<ReturnType<typeof account>['device']>>;

// Two or more devices of one account against one server. Each one has its own storage, network and
// clock: `skewMs` is how far its clock is ahead of the server's.
function account() {
  const clock = fakeScheduler();
  const server = createSyncServer(clock.scheduler.now);
  let devices = 0;
  async function device(skewMs = 0, { online = true } = {}) {
    const link = connectTo(server, clock.scheduler);
    link.network.online = online;
    const local = fakeStores();
    const scheduler = { ...clock.scheduler, now: () => clock.scheduler.now() + skewMs };
    const fill = countingFill();
    const mark = (devices += 1);
    const { options, backing } = bootOptions();
    const open = async (initial?: ProgressSnapshot) => {
      const stores = initial === undefined ? local : fakeStores(initial);
      const engine = createProgressSync({
        transport: link.transport,
        stores: stores.stores,
        scheduler,
        randomFill: (bytes) => {
          fill(bytes);
          bytes[0] = mark;
          return bytes;
        },
      });
      await engine.boot(bootOptions({}, backing).options);
      engine.start();
      return { engine, local: stores };
    };
    const { engine } = await open();
    const reflect = (text: string) =>
      local.edit('lab', (lab) => {
        lab.records['rust-01'] = { ...lab.records['rust-01'], reflection: text };
      });
    const reflection = (): unknown => local.snapshot.lab.records['rust-01']?.reflection;
    return { engine, link, local, options, open, reflect, reflection };
  }
  const reflectionKept = () => server.areas().exercises[0]?.reflection?.text;
  return { clock, server, device, reflectionKept };
}

// «Borrar todo» from this device, in the order of F8: the server, the local stores and the engine.
function borrarTodo(server: SyncServer, { engine, local }: Device, serverTakes = async () => {}) {
  return engine.exclusive(
    'reset',
    async () => {
      await serverTakes();
      await engine.withoutEnqueuing(async () => {
        server.reset();
        local.edit('lab', (lab) => (lab.records = {}));
        local.edit('route', (route) => (route.completed = []));
      });
      await engine.afterOwnReset();
    },
    () => undefined,
  );
}

describe('two devices of one account', () => {
  it('converge on the last writing (US2)', async () => {
    const { clock, device, reflectionKept } = account();
    const laptop = await device();
    const phone = await device();
    laptop.reflect('en la notebook');
    await clock.advance(MINUTE);
    phone.reflect('en el teléfono');
    await clock.advance(MINUTE);
    expect(reflectionKept()).toBe('en el teléfono');
    laptop.engine.onVisible();
    await clock.advance(MINUTE);
    expect(laptop.reflection()).toBe('en el teléfono');
  });

  it.each([
    { device: 'one hour slow', skewMs: -60 * MINUTE },
    { device: 'one hour fast', skewMs: 60 * MINUTE },
  ])(
    'keep the last writing offline when the clock of one is $device (FR-002)',
    async ({ skewMs }) => {
      const { clock, device, reflectionKept } = account();
      const skewed = await device(skewMs);
      const exact = await device();
      // Both have had an answer, so both know how far off their clock is.
      for (const each of [skewed, exact]) {
        each.local.edit('route', (route) => route.completed.push('rust-1-1'));
        await clock.advance(MINUTE);
      }
      const [older, newer] = skewMs < 0 ? [skewed, exact] : [exact, skewed];
      skewed.link.network.online = false;
      exact.link.network.online = false;
      older.reflect('escrito primero');
      await clock.advance(30 * MINUTE);
      newer.reflect('escrito último');
      await clock.advance(30 * MINUTE);
      for (const each of [exact, skewed]) {
        each.link.network.online = true;
        each.engine.onOnline();
        await clock.advance(2 * MINUTE);
      }
      expect(reflectionKept()).toBe('escrito último');
    },
  );

  // The server dates an operation at + (now − sentAt): a slow request moves its clock forward.
  it('do not lose what was typed while a slower request was on its way', async () => {
    const { clock, device, reflectionKept } = account();
    const laptop = await device();
    laptop.link.network.upMs = 3_000;
    laptop.reflect('Hola');
    await clock.advance(2_500);
    laptop.link.network.upMs = 0;
    laptop.reflect('Hola mundo');
    await clock.advance(MINUTE);
    expect(reflectionKept()).toBe('Hola mundo');
    expect(laptop.reflection()).toBe('Hola mundo');
  });
});

describe('a device that does not know the epoch of the account', () => {
  const SKEWS = [
    { device: 'on time', skewMs: 0 },
    { device: 'one hour slow', skewMs: -60 * MINUTE },
    { device: 'one hour fast', skewMs: 60 * MINUTE },
  ];

  it.each(SKEWS)(
    'keeps and sends what was written after the last «Borrar todo», $device',
    async ({ skewMs }) => {
      const { clock, server, device, reflectionKept } = account();
      server.reset();
      await clock.advance(60 * MINUTE);
      const phone = await device(skewMs, { online: false });
      phone.reflect('dos horas de trabajo');
      await clock.advance(MINUTE);
      phone.link.network.online = true;
      phone.engine.onOnline();
      await clock.advance(MINUTE);
      expect(reflectionKept()).toBe('dos horas de trabajo');
      expect(phone.reflection()).toBe('dos horas de trabajo');
      expect(phone.engine.state.getState().epochChange).toBeNull();
    },
  );

  it.each(SKEWS)(
    'sets aside what was written before it and never sends it, $device (FR-075)',
    async ({ skewMs }) => {
      const { clock, server, device, reflectionKept } = account();
      const phone = await device(skewMs, { online: false });
      phone.reflect('lo que después borré');
      await clock.advance(MINUTE);
      server.reset();
      await clock.advance(MINUTE);
      phone.link.network.online = true;
      phone.engine.onOnline();
      await clock.advance(MINUTE);
      expect(reflectionKept()).toBeUndefined();
      expect(phone.engine.state.getState().epochChange?.copy?.count).toBe(1);
    },
  );

  // A quiet boot writes no copy: without one saved by the first change, a reload would forget the
  // epoch the queue was made in.
  it('remembers the epoch of the first queued change across a reload', async () => {
    const { clock, server, device, reflectionKept } = account();
    const laptop = await device();
    laptop.link.network.online = false;
    laptop.reflect('lo que después borré');
    await clock.advance(MINUTE);
    server.reset();
    laptop.link.network.online = true;
    await laptop.open(laptop.local.snapshot);
    await clock.advance(MINUTE);
    expect(reflectionKept()).toBeUndefined();
    expect(laptop.link.sends.every((envelope) => envelope.epoch === 1)).toBe(true);
  });
});

describe('«Borrar todo» with requests on their way', () => {
  it.each([
    { moment: 'applied before the reset, answered after it', upMs: 0, downMs: 8_000 },
    { moment: 'reaching the server after the reset', upMs: 8_000, downMs: 0 },
  ])('ignores a batch $moment', async ({ upMs, downMs }) => {
    const { clock, server, device, reflectionKept } = account();
    const laptop = await device();
    Object.assign(laptop.link.network, { upMs, downMs });
    laptop.reflect('borrame');
    await clock.advance(2_100);
    Object.assign(laptop.link.network, { upMs: 0, downMs: 0 });
    await borrarTodo(server, laptop);
    laptop.local.edit('route', (route) => route.completed.push('rust-1-2'));
    await clock.advance(MINUTE);
    expect(laptop.reflection()).toBeUndefined();
    expect(reflectionKept()).toBeUndefined();
    expect(server.areas().route.marks.map((mark) => mark.itemKey)).toEqual(['rust-1-2']);
    expect(laptop.engine.state.getState()).toMatchObject({
      status: 'synced',
      unsentCount: 0,
      epochChange: null,
    });
  });

  it('sends nothing while it runs', async () => {
    const { clock, server, device } = account();
    const laptop = await device();
    laptop.local.edit('route', (route) => route.completed.push('rust-1-1'));
    const slow = () => new Promise<void>((resolve) => clock.scheduler.setTimeout(resolve, 5_000));
    const done = borrarTodo(server, laptop, slow);
    await clock.advance(4_000);
    expect(laptop.link.sends).toEqual([]);
    await clock.advance(MINUTE);
    await done;
    expect(laptop.link.sends).toEqual([]);
  });
});

describe('an answer given with an older content than the server has (FR-007)', () => {
  it('earns its flag after signing out and in again with the new content', async () => {
    const { clock, server, device } = account();
    server.publish('f'.repeat(32));
    const school = await device();
    school.local.edit('lab', (lab) => {
      lab.records['rust-01'] = { prediction: 2, predictionCorrect: true };
    });
    await clock.advance(MINUTE);
    expect(server.areas().exercises[0].predictionCorrect.value).toBe(false);
    await school.engine.flushNow();
    school.engine.afterSignOut('discard');
    server.publish(CONTENT_VERSION);
    await school.open();
    await clock.advance(MINUTE);
    expect(server.areas().exercises[0].predictionCorrect.value).toBe(true);
  });
});

// The server applied «Hola» and the device never learned it: what was typed afterwards must not lose
// to it (FR-002).
describe('a batch whose answer is lost', () => {
  it.each([
    { what: 'after the 60 s limit', upMs: 30_000, downMs: 30_000, typedAt: 12_000 },
    { what: 'after a short cut', upMs: 8_000, downMs: 1_000, typedAt: 5_000 },
  ])('keeps the newest text, $what', async ({ upMs, downMs, typedAt }) => {
    const { clock, device, reflectionKept } = account();
    const laptop = await device();
    Object.assign(laptop.link.network, { upMs, downMs, losesAnswers: true });
    laptop.reflect('Hola');
    await clock.advance(typedAt);
    laptop.reflect('Hola mundo');
    await clock.advance(2_500);
    Object.assign(laptop.link.network, { losesAnswers: false, upMs: 0, downMs: 0 });
    await clock.advance(3 * MINUTE);
    expect(reflectionKept()).toBe('Hola mundo');
    expect(laptop.reflection()).toBe('Hola mundo');
    expect(laptop.engine.state.getState()).toMatchObject({ status: 'synced', unsentCount: 0 });
  });

  it.each([
    { when: 'before the batch arrives', closesAt: 4_000 },
    { when: 'after the server applied it', closesAt: 8_000 },
  ])('keeps the newest text when the page is closed $when', async ({ closesAt }) => {
    const { clock, device, reflectionKept } = account();
    const laptop = await device();
    Object.assign(laptop.link.network, { upMs: 5_000, downMs: 30 * DAY });
    laptop.reflect('Hola');
    await clock.advance(3_000);
    laptop.reflect('Hola mundo');
    await clock.advance(closesAt - 3_000);
    laptop.engine.onPageHide();
    await clock.advance(MINUTE);
    expect(reflectionKept()).toBe('Hola mundo');
  });

  // The browser killed the tab: neither the answer nor «pagehide» came.
  async function diedWithTheBatchOnItsWay(upMs = 0) {
    const setup = account();
    const laptop = await setup.device();
    Object.assign(laptop.link.network, { upMs, downMs: 30 * DAY });
    laptop.reflect('Hola');
    await setup.clock.advance(10_000);
    laptop.reflect('Hola mundo');
    await setup.clock.advance(1_000);
    Object.assign(laptop.link.network, { upMs: 0, downMs: 0 });
    return { ...setup, laptop };
  }

  it.each([
    { when: 'at once', upMs: 0 },
    { when: '30 s later', upMs: 30_000 },
  ])('keeps the newest text when reopened, the server having applied $when', async ({ upMs }) => {
    const { clock, laptop, reflectionKept } = await diedWithTheBatchOnItsWay(upMs);
    await clock.advance(MINUTE);
    const { local } = await laptop.open(laptop.local.snapshot);
    await clock.advance(MINUTE);
    expect(reflectionKept()).toBe('Hola mundo');
    expect(local.snapshot.lab.records['rust-01']?.reflection).toBe('Hola mundo');
  });

  it('does not let a tab reopened three days later win over another device', async () => {
    const { clock, device, laptop, reflectionKept } = await diedWithTheBatchOnItsWay();
    await clock.advance(DAY);
    const phone = await device();
    phone.reflect('escrito ayer en el teléfono');
    await clock.advance(MINUTE);
    await clock.advance(2 * DAY);
    const { local } = await laptop.open(laptop.local.snapshot);
    await clock.advance(MINUTE);
    expect(reflectionKept()).toBe('escrito ayer en el teléfono');
    expect(local.snapshot.lab.records['rust-01']?.reflection).toBe('escrito ayer en el teléfono');
  });
});

describe('a second tab of the same account', () => {
  it('dates again before its batch what was typed while a slow upload of the first went on', async () => {
    const { clock, device, reflectionKept } = account();
    const laptop = await device();
    Object.assign(laptop.link.network, { upMs: 25_000, downMs: 20_000 });
    laptop.reflect('viejo');
    await clock.advance(2_500);
    Object.assign(laptop.link.network, { upMs: 0, downMs: 0, photoMs: 30_000 });
    laptop.reflect('nuevo');
    await clock.advance(5_000);
    // It opens with «nuevo» waiting, and sends only once its photo arrives, after «viejo» landed.
    const opening = laptop.open(laptop.local.snapshot);
    await clock.advance(MINUTE);
    await opening;
    await clock.advance(MINUTE);
    expect(reflectionKept()).toBe('nuevo');
  });
});

// The same loss with the real transport and ApiClient: the 60 s limit is what gives the batch up.
describe('a batch given up by the time limit of the transport', () => {
  const start = Date.UTC(2026, 9, 28, 12);
  beforeEach(() => void vi.useFakeTimers({ now: start }));
  afterEach(() => void vi.useRealTimers());

  it('keeps the newest text when the server had applied it', async () => {
    const server = createSyncServer(Date.now);
    let batches = 0;
    const fetch: FetchLike = async (path, init) => {
      if (path === '/api/progress') {
        const read = server.read(null);
        if (read.kind !== 'photo') throw new Error('the server has a photo');
        const { areas, ...head } = read.photo;
        return Response.json({ ...head, full: true, ...areas });
      }
      const envelope = JSON.parse(String(init.body)) as SyncEnvelope;
      batches += 1;
      if (batches === 1) {
        setTimeout(() => server.sync(envelope), 30_000);
        return new Promise((_resolve, reject) =>
          init.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
        );
      }
      const outcome = server.sync(envelope);
      if (outcome.kind !== 'answered') throw new Error('the server answers');
      const { full, changes, ...answer } = outcome.response;
      return Response.json({ ...answer, changes: { full, ...changes } });
    };
    const readCookies = () => 'XSRF-TOKEN=t';
    const local = fakeStores();
    const engine = createProgressSync({
      transport: createSyncTransport({
        client: createApiClient({ fetch, readCookies }),
        fetch,
        readCookies,
      }),
      stores: local.stores,
      scheduler: {
        now: Date.now,
        setTimeout: (run, ms) => setTimeout(run, ms),
        clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      },
      randomFill: countingFill(),
    });
    await engine.boot(bootOptions().options);
    engine.start();
    const reflect = (text: string) =>
      local.edit('lab', (lab) => {
        lab.records['rust-01'] = { ...lab.records['rust-01'], reflection: text };
      });
    reflect('Hola');
    await vi.advanceTimersByTimeAsync(12_000);
    reflect('Hola mundo');
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect(server.areas().exercises[0]?.reflection?.text).toBe('Hola mundo');
    expect(local.snapshot.lab.records['rust-01']?.reflection).toBe('Hola mundo');
    expect(engine.state.getState()).toMatchObject({ status: 'synced', unsentCount: 0 });
  });
});
