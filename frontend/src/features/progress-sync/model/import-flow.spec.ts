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
import type { V1Candidate, V1Parsers } from './v1-import';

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

describe('the v1 of the browser that this version does not fully know', () => {
  const report = { written: {}, omitted: [], replaced: [], conflicts: [] };
  const candidate: V1Candidate = {
    texts: {
      route: '{"completed":["rust-1-1"]}',
      lab: '{"records":{"retired":{}}}',
      campaign: '{"seals":{"old":1}}',
      systems: '{"records":{}}',
    },
    summary: { solvedCount: 0, lastResultAt: null },
  };

  async function importedWith(parsers: V1Parsers, offered: V1Candidate = candidate) {
    const network = fakeTransport();
    network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
    network.imports.push({ kind: 'imported', report, replayed: false });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    const { options } = bootOptions();
    await engine.boot({ ...options, v1: { ...options.v1, candidate: offered, parsers } });
    await engine.answerImport(true);
    return engine.state.getState().lastImport;
  }

  it('reports each section that loses something on the way (ADR 0003)', async () => {
    const lastImport = await importedWith({
      route: (raw) => raw,
      lab: () => ({ records: {} }),
      campaign: () => ({ seals: {} }),
      systems: (raw) => raw,
    });

    expect(lastImport?.omitted).toEqual([
      { path: 'laboratorio', reason: 'not_recognized' },
      { path: 'campaña', reason: 'not_recognized' },
    ]);
  });

  it('adds nothing when every section is kept whole', async () => {
    const keep = (raw: unknown): unknown => raw;
    const lastImport = await importedWith({
      route: keep,
      lab: keep,
      campaign: keep,
      systems: keep,
    });

    expect(lastImport).toEqual(report);
  });

  it('reports nothing of a section that the browser does not have', async () => {
    const drop = (): unknown => ({});
    const onlyRoute = { ...candidate, texts: { route: candidate.texts.route } };
    const lastImport = await importedWith(
      { route: drop, lab: drop, campaign: drop, systems: drop },
      onlyRoute,
    );

    expect(lastImport?.omitted).toEqual([{ path: 'recorrido', reason: 'not_recognized' }]);
  });
});
