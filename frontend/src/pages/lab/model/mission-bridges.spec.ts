import { describe, expect, it } from 'vitest';
import type { AttemptPermission, DerivedWorld } from '../../../entities/campaign';
import type { Exercise } from '../../../entities/exercise';
import {
  backLabel,
  campaignLock,
  finishHref,
  missionContext,
  navigationList,
  type CampaignWorlds,
} from './mission-bridges';
import type { LabWorkshop } from './types';

const NO_LINK = { world: null, workshop: null };
const exercise = (id: string, language: 'rust' | 'go' = 'rust') => ({ id, language }) as Exercise;
const exercises = ['rust-01', 'rust-02', 'rust-31', 'rust-35', 'rust-103', 'rust-113'].map((id) =>
  exercise(id),
);
const byId = new Map(exercises.map((item) => [item.id, item]));

const robotStation = {
  id: 'rust-world-1',
  title: 'Estación del robot',
  missionIds: ['rust-02', 'rust-103'],
  missions: [
    { id: 'rust-02', points: 10, code: false, prediction: true },
    { id: 'rust-103', points: 0, code: false, prediction: false },
  ],
} as unknown as DerivedWorld;

function campaign(permission: Partial<AttemptPermission> = {}): CampaignWorlds {
  return {
    getWorlds: (language) => (language === 'rust' ? [robotStation] : []),
    canAttempt: () => ({
      allowed: true,
      reasons: [],
      worldId: 'rust-world-1',
      isBoss: false,
      ...permission,
    }),
  };
}

const cache: LabWorkshop = {
  id: 'cache',
  title: 'Una caché que aprende tus visitas',
  code: { rust: 'rust-113', go: 'go-137' },
  related: { rust: ['rust-31', 'rust-35'] },
};
const progress = (code: boolean) => ({ get: () => ({ progress: { code } }) });

describe('campaignLock', () => {
  it('does not lock without a campaign link, or for an allowed mission of the linked world', () => {
    expect(campaignLock(campaign(), NO_LINK, exercise('rust-103'))).toBeNull();
    expect(
      campaignLock(campaign(), { world: 'rust-world-1', workshop: null }, exercise('rust-02')),
    ).toBeNull();
  });

  it('locks a mission the campaign does not allow yet, with its reasons and its world', () => {
    const lock = campaignLock(
      campaign({ allowed: false, reasons: ['Completá las cinco misiones previas.'] }),
      { world: 'rust-world-1', workshop: 'cache' },
      exercise('rust-103'),
    );

    expect(lock).toEqual({
      allowed: false,
      reasons: ['Completá las cinco misiones previas.'],
      worldId: 'rust-world-1',
    });
  });

  it('explains a link that is not a mission of the world, and an unknown world', () => {
    const outside = campaignLock(
      campaign(),
      { world: 'rust-world-1', workshop: null },
      exercise('rust-01'),
    );
    const unknown = campaignLock(
      campaign(),
      { world: 'no-existe', workshop: null },
      exercise('rust-02'),
    );

    expect(outside?.reasons).toEqual(['El enlace no corresponde a una misión de este mundo.']);
    expect(outside?.worldId).toBe('rust-world-1');
    expect(unknown?.worldId).toBeNull();
  });
});

describe('navigationList', () => {
  const sources = { workshops: [cache], campaign: campaign() };

  it('walks the tools and then the core of the linked workshop', () => {
    const ids = navigationList(
      exercises,
      byId,
      sources,
      { world: null, workshop: 'cache' },
      'rust',
      'rust-35',
    ).map((item) => item.id);

    expect(ids).toEqual(['rust-31', 'rust-35', 'rust-113']);
  });

  it('walks the missions of the linked world when the exercise is not of the workshop', () => {
    const ids = navigationList(
      exercises,
      byId,
      sources,
      { world: 'rust-world-1', workshop: 'cache' },
      'rust',
      'rust-02',
    ).map((item) => item.id);

    expect(ids).toEqual(['rust-02', 'rust-103']);
  });

  it('walks every exercise of the language without a link, or with ?sistema= empty', () => {
    expect(navigationList(exercises, byId, sources, NO_LINK, 'rust', 'rust-02')).toHaveLength(6);
    expect(
      navigationList(exercises, byId, sources, { world: null, workshop: '' }, 'rust', 'rust-113'),
    ).toHaveLength(6);
  });
});

describe('the way back', () => {
  it('goes to the build part of the workshop, then to the world, then to the map', () => {
    expect(finishHref({ world: 'rust-world-1', workshop: 'cache' }, 'go')).toBe(
      '?taller=cache&parte=build&lenguaje=go#sistemas',
    );
    expect(finishHref({ world: 'rust-world-1', workshop: null }, 'rust')).toBe(
      '?mundo=rust-world-1#campana',
    );
    expect(finishHref(NO_LINK, 'rust')).toBeNull();
  });

  it('KNOWN DEFECT (spec 021, rareza 4): says «Volver al mapa» inside a campaign mission', () => {
    expect(backLabel({ world: 'rust-world-1', workshop: null })).toBe('Volver al mapa');
    expect(backLabel({ world: null, workshop: '' })).toBe('Volver al taller');
  });
});

describe('missionContext', () => {
  const sources = { workshops: [cache], progress: progress(false), campaign: campaign() };

  it('names the core and the previous tools of the linked workshop', () => {
    const core = missionContext(sources, { world: null, workshop: 'cache' }, exercise('rust-113'));
    const tool = missionContext(sources, { world: null, workshop: 'cache' }, exercise('rust-31'));

    expect(core).toEqual({
      kind: 'workshop',
      href: '?taller=cache&parte=build&lenguaje=rust#sistemas',
      title: 'Una caché que aprende tus visitas',
      role: 'core',
      verified: false,
    });
    expect(tool).toMatchObject({ role: 'tool' });
  });

  it('marks the core verified with the code seal of the workshop', () => {
    const context = missionContext(
      { ...sources, progress: progress(true) },
      { world: null, workshop: 'cache' },
      exercise('rust-113'),
    );

    expect(context).toMatchObject({ verified: true });
  });

  it('prefers the workshop to the campaign, and falls back to the campaign mission', () => {
    const both = missionContext(
      sources,
      { world: 'rust-world-1', workshop: 'cache' },
      exercise('rust-113'),
    );
    const mission = missionContext(
      sources,
      { world: 'rust-world-1', workshop: 'cache' },
      exercise('rust-02'),
    );

    expect(both?.kind).toBe('workshop');
    expect(mission).toEqual({
      kind: 'campaign',
      href: '?mundo=rust-world-1#campana',
      title: 'Estación del robot',
      points: 10,
      code: false,
      prediction: true,
    });
  });

  it('is empty outside a mission, for another language and with an unknown workshop', () => {
    expect(missionContext(sources, NO_LINK, exercise('rust-02'))).toBeNull();
    expect(
      missionContext(sources, { world: null, workshop: 'cache' }, exercise('rust-01')),
    ).toBeNull();
    expect(
      missionContext(sources, { world: null, workshop: 'cache' }, exercise('rust-113', 'go')),
    ).toBeNull();
    expect(
      missionContext(sources, { world: null, workshop: 'no-existe' }, exercise('rust-113')),
    ).toBeNull();
  });
});

describe('a Go mission', () => {
  const roverStation = {
    id: 'go-world-1',
    title: 'La estación del rover',
    missionIds: ['go-06', 'go-103'],
    missions: [{ id: 'go-06', points: 30, code: true, prediction: true }],
  } as unknown as DerivedWorld;
  const goCampaign: CampaignWorlds = {
    getWorlds: (language) => (language === 'go' ? [roverStation] : [robotStation]),
    canAttempt: () => ({
      allowed: true,
      reasons: [],
      worldId: 'go-world-1',
      isBoss: false,
    }),
  };
  const link = { world: 'go-world-1', workshop: null };

  it('takes its context from the Go worlds', () => {
    const context = missionContext(
      { workshops: [], progress: progress(false), campaign: goCampaign },
      link,
      exercise('go-06', 'go'),
    );

    expect(context).toEqual({
      kind: 'campaign',
      href: '?mundo=go-world-1#campana',
      title: 'La estación del rover',
      points: 30,
      code: true,
      prediction: true,
    });
  });

  it('walks the missions of the Go world', () => {
    const goExercises = ['go-01', 'go-06', 'go-103'].map((id) => exercise(id, 'go'));

    const ids = navigationList(
      goExercises,
      new Map(goExercises.map((item) => [item.id, item])),
      { workshops: [], campaign: goCampaign },
      link,
      'go',
      'go-06',
    ).map((item) => item.id);

    expect(ids).toEqual(['go-06', 'go-103']);
  });

  it('is not locked by the Rust world list', () => {
    expect(campaignLock(goCampaign, link, exercise('go-06', 'go'))).toBeNull();
  });
});
