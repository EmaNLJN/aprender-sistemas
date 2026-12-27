import { describe, expect, it } from 'vitest';
import { createMemoryStorage } from './account-space';
import { createProgressSync, type ProgressSyncEngine } from './create-progress-sync';
import {
  bootOptions,
  countingFill,
  fakeScheduler,
  fakeStores,
  fakeTransport,
} from './progress-sync.fixture';
import { replicatedStorage } from './replicated-storage.fixture';
import { areasWith, exerciseRowFactory, photoFactory } from './server-rows.factory';
import { connectTo, createSyncServer } from './sync-server.fixture';

// 200 sequences, in groups so that each one is far from its time limit.
const FIRST_SEEDS = [1, 51, 101, 151] as const;
const SEEDS_PER_GROUP = 50;
const STEPS = 30;
const EXERCISES = ['rust-01', 'rust-02'] as const;

// A small seeded generator (mulberry32), so a failing seed can be run again.
function random(seed: number) {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    below: (limit: number) => Math.floor(next() * limit),
    pick: <V>(items: readonly V[]) => items[Math.floor(next() * items.length)] as V,
  };
}

async function run(seed: number): Promise<string[]> {
  const chance = random(seed);
  const clock = fakeScheduler();
  const server = createSyncServer(clock.scheduler.now);
  const engines: ProgressSyncEngine[] = [];
  const tabs = 2 + (seed % 2);
  const browser = replicatedStorage(
    tabs,
    (tab, key) => {
      if (key.endsWith(':cola') || key.endsWith(':copia')) engines[tab]?.onSpaceChanged();
    },
    // Within a few milliseconds, as between the processes of two tabs.
    (arrive) => clock.scheduler.setTimeout(arrive, chance.below(40)),
  );
  const links: ReturnType<typeof connectTo>[] = [];
  const locals: ReturnType<typeof fakeStores>[] = [];
  for (let tab = 0; tab < tabs; tab += 1) {
    const link = connectTo(server, clock.scheduler);
    const local = fakeStores();
    const fill = countingFill();
    const engine = createProgressSync({
      transport: link.transport,
      stores: local.stores,
      scheduler: clock.scheduler,
      randomFill: (bytes) => {
        fill(bytes);
        bytes[0] = tab + 1;
        return bytes;
      },
    });
    const { options } = bootOptions({ createMemory: createMemoryStorage }, browser.view(tab));
    await engine.boot(options);
    engine.start();
    await clock.advance(100);
    engines.push(engine);
    links.push(link);
    locals.push(local);
  }

  const last = new Map<string, string>();
  let typing = 0;
  for (let step = 0; step < STEPS; step += 1) {
    const tab = chance.below(tabs);
    const what = chance.next();
    if (what < 0.6) {
      const exerciseId = chance.pick(EXERCISES);
      const text = `v${step}`;
      // A person takes a moment to go to another tab; in the same one, keys follow each other.
      await clock.advance(tab === typing ? 1 : 200);
      typing = tab;
      (locals[tab] as ReturnType<typeof fakeStores>).edit('lab', (lab) => {
        lab.records[exerciseId] = { ...lab.records[exerciseId], reflection: text };
      });
      last.set(exerciseId, text);
    } else if (what < 0.75) {
      // One network for all the tabs.
      const speed = { upMs: chance.pick([0, 20, 500, 3_000]), downMs: chance.pick([0, 500]) };
      for (const link of links) Object.assign(link.network, speed);
    } else if (what < 0.85) {
      (engines[tab] as ProgressSyncEngine).onHidden();
    }
    await clock.advance(chance.pick([0, 0, 5, 30, 200, 2_100, 12_000]));
  }

  for (const link of links) Object.assign(link.network, { upMs: 0, downMs: 0 });
  await clock.advance(300_000);
  for (const engine of engines) engine.onVisible();
  await clock.advance(60_000);

  const kept = new Map(
    server.areas().exercises.map((row) => [row.exerciseId, row.reflection?.text]),
  );
  return [...last].flatMap(([exerciseId, text]) => {
    const shown = locals.map((local) => local.snapshot.lab.records[exerciseId]?.reflection);
    const right = kept.get(exerciseId) === text && shown.every((value) => value === text);
    return right ? [] : [`${exerciseId}: ${text}, server ${kept.get(exerciseId)}, tabs ${shown}`];
  });
}

describe('tabs that write the queue at the same time', () => {
  it.each(FIRST_SEEDS)(
    `lose nothing that was typed (${SEEDS_PER_GROUP} sequences from seed %i)`,
    async (firstSeed) => {
      const lost: string[] = [];
      const end = firstSeed + SEEDS_PER_GROUP;
      for (let seed = firstSeed; seed < end && lost.length < 3; seed += 1) {
        for (const problem of await run(seed)) lost.push(`seed ${seed} ${problem}`);
      }
      expect(lost).toEqual([]);
    },
    120_000,
  );
});

// The case the sequences above found in the browser: the other tab settles what it sent from a view
// that does not yet hold the next key, and writes the queue over it.
describe('a key typed while the other tab settles what it had sent', () => {
  it('stays on the screen and in the queue', async () => {
    const clock = fakeScheduler();
    const browser = replicatedStorage(2, () => undefined);
    const tabs = await Promise.all(
      [0, 1].map(async (tab) => {
        const network = fakeTransport();
        network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
        const local = fakeStores();
        const fill = countingFill();
        const engine = createProgressSync({
          transport: network.transport,
          stores: local.stores,
          scheduler: clock.scheduler,
          randomFill: (bytes) => {
            fill(bytes);
            bytes[0] = tab + 1;
            return bytes;
          },
        });
        await engine.boot(bootOptions({}, browser.view(tab)).options);
        engine.start();
        const type = (text: string) =>
          local.edit('lab', (lab) => (lab.records['rust-01'] = { reflection: text }));
        const shown = () => local.snapshot.lab.records['rust-01']?.reflection;
        return { engine, network, type, shown };
      }),
    );
    const [typing, other] = tabs as [(typeof tabs)[number], (typeof tabs)[number]];
    let answer = () => {};
    const send = other.network.transport.sendBatch.bind(other.network.transport);
    other.network.transport.sendBatch = async (envelope, userId) => {
      const outcome = await send(envelope, userId);
      await new Promise<void>((resolve) => (answer = resolve));
      if (outcome.kind !== 'answered') return outcome;
      // The server answers with the row it just wrote.
      const reflection = { text: 'hol', at: envelope.operations[0].at };
      const row = exerciseRowFactory.build({ revision: 2, reflection });
      const changes = areasWith({ exercises: [row] });
      return { ...outcome, response: { ...outcome.response, revision: 2, changes } };
    };

    typing.type('hol');
    browser.deliver();
    const flushing = other.engine.flushNow();
    await clock.advance(0);
    browser.deliver();
    await clock.advance(100);
    typing.type('hola');
    answer();
    await flushing;
    browser.deliver();
    typing.engine.onSpaceChanged();

    expect(typing.shown()).toBe('hola');
    await clock.advance(10_000);
    expect(typing.network.calls.sends.at(-1)?.operations).toMatchObject([{ text: 'hola' }]);
  });
});

describe('«Borrar todo» in another tab of the browser', () => {
  async function twoTabs() {
    const clock = fakeScheduler();
    const server = createSyncServer(clock.scheduler.now);
    const engines: ProgressSyncEngine[] = [];
    const browser = replicatedStorage(
      2,
      (tab) => engines[tab]?.onSpaceChanged(),
      (arrive) => clock.scheduler.setTimeout(arrive, 5),
    );
    const open = async (tab: number) => {
      const link = connectTo(server, clock.scheduler);
      const local = fakeStores();
      const fill = countingFill();
      const engine = createProgressSync({
        transport: link.transport,
        stores: local.stores,
        scheduler: clock.scheduler,
        randomFill: (bytes) => {
          fill(bytes);
          bytes[0] = tab + 1;
          return bytes;
        },
      });
      engines[tab] = engine;
      await engine.boot(bootOptions({}, browser.view(tab)).options);
      engine.start();
      await clock.advance(100);
      return { engine, link, local };
    };
    const here = await open(0);
    const there = await open(1);
    const eraseThere = async () => {
      await there.engine.exclusive(
        'reset',
        async () => {
          server.reset();
          there.engine.beginOwnReset();
          await there.engine.afterOwnReset();
        },
        () => undefined,
      );
      await clock.advance(1_000);
    };
    return { clock, here, there, eraseThere };
  }

  it('is told as a change of epoch, without anything set aside when nothing was waiting', async () => {
    const { clock, here, there, eraseThere } = await twoTabs();
    const erasedAt = new Date(clock.scheduler.now()).toISOString();
    await eraseThere();
    expect(here.engine.state.getState().epochChange).toEqual({
      resetAt: erasedAt,
      ownReset: false,
      copy: null,
    });
    expect(there.engine.state.getState().epochChange).toBeNull();
  });

  it('is told too to a tab whose changes had not left', async () => {
    const { clock, here, eraseThere } = await twoTabs();
    here.link.network.online = false;
    here.local.edit('route', (route) => {
      route.completed.push('rust-1-1');
    });
    await clock.advance(3_000);
    await eraseThere();
    expect(here.engine.state.getState().epochChange).toMatchObject({ ownReset: false });
  });
});
