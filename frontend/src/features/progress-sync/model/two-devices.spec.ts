import { describe, expect, it } from 'vitest';
import { createProgressSync } from './create-progress-sync';
import type { ProgressSnapshot } from './progress-snapshot';
import { bootOptions, countingFill, fakeScheduler, fakeStores } from './progress-sync.fixture';
import { connectTo, createSyncServer } from './sync-server.fixture';

const MINUTE = 60_000;

// Two or more devices of one account against one server. Each one has its own storage, network and
// clock: `skewMs` is how far its clock is ahead of the server's.
function account() {
  const clock = fakeScheduler();
  const server = createSyncServer(clock.scheduler.now);
  let devices = 0;
  async function device(skewMs = 0) {
    const link = connectTo(server, clock.scheduler);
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
    const reflection = () => local.snapshot.lab.records['rust-01']?.reflection;
    return { engine, link, local, options, open, reflect, reflection };
  }
  const reflectionKept = () => server.areas().exercises[0]?.reflection?.text;
  return { clock, server, device, reflectionKept };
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
});
