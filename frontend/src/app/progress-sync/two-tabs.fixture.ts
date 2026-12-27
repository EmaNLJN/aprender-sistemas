// Two documents of one account over one browser storage: each with its own module graph, the real
// entity stores, their adapters and the engine. Only the server is a double.
import { vi } from 'vitest';
import curriculum from '../../../../build/curriculum.json';
import {
  countingFill,
  fakeScheduler,
  fakeTransport,
} from '../../features/progress-sync/model/progress-sync.fixture';
import { photoFactory } from '../../features/progress-sync/model/server-rows.factory';
import type { Content } from '../content/content';

const USER_ID = 41;
const content = curriculum as unknown as Content;

export async function twoTabWorld() {
  const clock = fakeScheduler();
  const backing = (await import('../../features/progress-sync')).createMemoryStorage();
  let opened = 0;

  // `photoRevision` above 0 makes the boot store the copy.
  async function openTab({ photoRevision = 0 } = {}) {
    vi.resetModules();
    opened += 1;
    const features = await import('../../features/progress-sync');
    const { bindProgressStorage } = await import('../../shared/lib/progress-storage');
    const space = features.createSpaceStorage(USER_ID, backing);
    bindProgressStorage({ storage: space, persistence: () => 'browser' });
    const { exerciseCatalog, labStore } = await import('../../entities/exercise');
    const { MILESTONE_IDS, routeStore } = await import('../../entities/guide');
    const { progressStores } = await import('./store-adapters');
    const { createProgressContext } = await import('./progress-context');
    exerciseCatalog.init({
      rustEssentials: content.essentials.rust,
      goEssentials: content.essentials.go,
      rustLab: content.lab.rust,
      rustQuests: content.quests.rust,
      goLab: content.lab.go,
      goQuests: content.quests.go,
      systemsLowlevel: content.cores.lowlevel,
      systemsInfra: content.cores.infra,
      systemsPlay: content.cores.play,
      systemsPc: content.cores.pc,
    });
    const network = fakeTransport();
    const photo = photoFactory.build({ revision: photoRevision });
    network.reads.push({ kind: 'photo', photo, etag: null });
    const fill = countingFill();
    const tabNumber = opened;
    const engine = features.createProgressSync({
      transport: network.transport,
      stores: progressStores(space, features.blankSnapshot),
      scheduler: clock.scheduler,
      randomFill: (bytes) => {
        fill(bytes);
        bytes[0] = tabNumber;
        return bytes;
      },
    });
    await engine.boot({
      userId: USER_ID,
      mode: 'browser',
      space,
      context: createProgressContext(content, 'v', features.blankSnapshot, MILESTONE_IDS),
      v1: {
        candidate: null,
        keys: { route: 'r', lab: 'l', campaign: 'c', systems: 's' },
        parsers: {
          route: (raw) => raw,
          lab: (raw) => raw,
          campaign: (raw) => raw,
          systems: (raw) => raw,
        },
        storage: backing,
      },
      createMemory: features.createMemoryStorage,
      rememberSharedMode: () => {},
    });
    engine.start();
    // The order of the app: the views open the stores once the progress has booted.
    labStore.open(exerciseCatalog);
    routeStore.open(content.guide);

    return {
      engine,
      network,
      lab: labStore,
      route: routeStore,
      edit(exerciseId: string, patch: Record<string, unknown>) {
        const { records } = labStore.getProgress();
        records[exerciseId] = Object.assign(records[exerciseId] ?? {}, patch);
        labStore.save();
      },
      sent: () => network.calls.sends.flatMap((envelope) => envelope.operations),
    };
  }

  return { openTab, advance: clock.advance, backing };
}
