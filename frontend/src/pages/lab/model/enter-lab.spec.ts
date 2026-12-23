import { beforeEach, describe, expect, it, vi } from 'vitest';

const engines = vi.hoisted(() => ({
  campaign: {
    refreshFromLab: vi.fn(),
    getWorlds: vi.fn(() => []),
    canAttempt: vi.fn(() => ({
      allowed: false,
      reasons: ['Todavía no.'],
      worldId: null,
      isBoss: false,
    })),
  },
  systems: { refreshFromLab: vi.fn() },
  progress: { records: {} as Record<string, object>, selected: { rust: 'rust-02', go: null } },
}));

vi.mock('../../../entities/campaign', () => ({ campaignEngine: engines.campaign }));
vi.mock('../../../entities/systems-workshop', () => ({ systemsEngine: engines.systems }));
vi.mock('../../../entities/exercise', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  labStore: {
    getProgress: () => engines.progress,
    exportState: () => ({ records: { ...engines.progress.records } }),
  },
}));

const { enterLab, showExercise } = await import('./enter-lab');
const { createLabSession } = await import('./lab-session');

const catalog = {
  exercises: [
    { id: 'rust-01', language: 'rust' },
    { id: 'rust-02', language: 'rust' },
  ],
  byId: new Map([
    ['rust-01', { id: 'rust-01', language: 'rust' }],
    ['rust-02', { id: 'rust-02', language: 'rust' }],
  ]),
} as never;

const link = (values: object) => ({
  exercise: null,
  phase: null,
  missionWorld: null,
  missionWorkshop: null,
  world: null,
  language: null,
  workshop: null,
  part: null,
  ...values,
});

describe('enterLab', () => {
  beforeEach(() => {
    engines.progress.records = {};
    vi.clearAllMocks();
  });

  it('refreshes both engines with the lab evidence, without syncing', () => {
    enterLab(createLabSession(), 'rust', link({}), catalog);

    expect(engines.campaign.refreshFromLab).toHaveBeenCalledTimes(1);
    expect(engines.systems.refreshFromLab).toHaveBeenCalledTimes(1);
  });

  it('leaves the empty record of the exercise it shows, in memory (D1, FR-017)', () => {
    const session = enterLab(createLabSession(), 'rust', link({ exercise: 'rust-01' }), catalog);

    expect(session.mode).toBe('exercise');
    expect(engines.progress.records).toEqual({ 'rust-01': {} });
  });

  it('creates no record on the map nor behind a campaign lock', () => {
    enterLab(createLabSession(), 'rust', link({}), catalog);
    enterLab(
      createLabSession(),
      'rust',
      link({ exercise: 'rust-01', missionWorld: 'rust-world-1' }),
      catalog,
    );

    expect(engines.progress.records).toEqual({});
  });

  it('showExercise, the path of the map and of «Siguiente», leaves the record that draftOf reads, and none behind a lock (D1)', () => {
    showExercise({ id: 'rust-02', language: 'rust' }, { world: null, workshop: null });
    showExercise({ id: 'rust-01', language: 'rust' }, { world: 'rust-world-1', workshop: null });

    expect(engines.progress.records).toEqual({ 'rust-02': {} });
  });
});
