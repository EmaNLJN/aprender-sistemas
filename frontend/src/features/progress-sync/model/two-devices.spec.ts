import { describe, expect, it } from 'vitest';
import { createProgressSync } from './create-progress-sync';
import { CONTENT_VERSION } from './progress-context.fixture';
import type { ProgressSnapshot } from './progress-snapshot';
import { bootOptions, countingFill, fakeScheduler, fakeStores } from './progress-sync.fixture';
import { connectTo, createSyncServer, type SyncServer } from './sync-server.fixture';

const MINUTE = 60_000;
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
