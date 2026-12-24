import { describe, expect, it } from 'vitest';
import { createProgressSync } from './create-progress-sync';
import {
  bootOptions,
  countingFill,
  fakeScheduler,
  fakeStores,
  fakeTransport,
} from './progress-sync.fixture';
import { photoFactory } from './server-rows.factory';

async function bootedEngine() {
  const network = fakeTransport();
  network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
  const engine = createProgressSync({
    transport: network.transport,
    stores: fakeStores().stores,
    scheduler: fakeScheduler().scheduler,
    randomFill: countingFill(),
  });
  await engine.boot(bootOptions().options);
  return { engine, network };
}

describe('what an import says', () => {
  it('tells the person to reload when the session expired', async () => {
    const { engine, network } = await bootedEngine();
    network.imports.push({ kind: 'failed', failure: { kind: 'signed-out' } });

    expect(await engine.importFile('{"version":1}')).toBe(
      'Tu sesión venció: recargá la página para ingresar y volvé a importar la copia.',
    );
  });
});
