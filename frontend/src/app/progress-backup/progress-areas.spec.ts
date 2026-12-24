import { describe, expect, it } from 'vitest';
import type { RouteArea, SectionPlan } from '../../features/progress-backup';
import {
  createProgressAreas,
  type EngineProgress,
  type LegacyProgressWindow,
} from './progress-areas';

interface Plan extends SectionPlan {
  state: unknown;
}

function engine<EnginePlan extends SectionPlan>(
  name: string,
  events: string[],
  removed: boolean | Promise<boolean> = true,
): EngineProgress<EnginePlan> {
  return {
    exportState: () => ({ marker: name }),
    planImport: (raw) => ({ state: raw, lossy: false }) as unknown as EnginePlan,
    applyImport: (plan) => {
      const { state } = plan as unknown as Plan;
      events.push(`${name}:applyImport:${JSON.stringify(state)}`);
      return { changed: true, storageAvailable: true };
    },
    reset: () =>
      removed instanceof Promise ? removed.then((value) => ({ removed: value })) : { removed },
    backups: () => [{ key: `${name}:respaldo`, text: name }],
  };
}

const route = { name: 'route' } as unknown as RouteArea;

function areasWith(
  legacy: LegacyProgressWindow,
  events: string[] = [],
  removed: { campaign?: boolean | Promise<boolean> } = {},
) {
  let current = legacy;
  const areas = createProgressAreas({
    route,
    campaign: engine('campaign', events, removed.campaign),
    systems: engine('systems', events),
    legacy: () => current,
  });
  return { areas, replace: (next: LegacyProgressWindow) => (current = next) };
}

describe('createProgressAreas', () => {
  it('passes the route store through', () => {
    expect(areasWith({}).areas.route).toBe(route);
  });

  it('reads the laboratory on every call, not when assembling', () => {
    const { areas, replace } = areasWith({});
    replace({
      TallerLab: {
        exportState: () => ({ marker: 'lab' }),
        planImport: () => ({ lossy: false }),
        applyImport: () => true,
        reset: () => true,
        backups: () => [{ key: 'taller-laboratorio-v1:respaldo', text: 'x' }],
      },
    });
    expect(areas.lab.exportState()).toEqual({ marker: 'lab' });
    expect(areas.lab.backups()).toEqual([{ key: 'taller-laboratorio-v1:respaldo', text: 'x' }]);
    expect(areas.lab.reset()).toBe(true);
  });

  it('treats an absent laboratory as nothing to export, reset or list', () => {
    const { areas } = areasWith({});
    expect(areas.lab.exportState()).toBeUndefined();
    expect(areas.lab.reset()).toBeUndefined();
    expect(areas.lab.backups()).toEqual([]);
  });

  it('lets planning an import throw the TypeError of today when the laboratory is absent', () => {
    const { areas } = areasWith({});
    expect(() => areas.lab.planImport({})).toThrow(TypeError);
  });

  it('lists the laboratory backups as empty when its adapter has no backups method', () => {
    const { areas } = areasWith({
      TallerLab: {
        exportState: () => undefined,
        planImport: () => ({ lossy: false }),
        applyImport: () => true,
        reset: () => true,
      },
    });
    expect(areas.lab.backups()).toEqual([]);
  });

  it('resolves the removed flag of each engine reset, also when the engine answers later', async () => {
    const synchronous = areasWith({}, [], { campaign: false });
    expect(await synchronous.areas.campaign.reset()).toBe(false);
    const asynchronous = areasWith({}, [], { campaign: Promise.resolve(true) });
    expect(await asynchronous.areas.campaign.reset()).toBe(true);
    expect(await asynchronous.areas.systems.reset()).toBe(true);
  });

  it('applies to each engine the plan it computed', async () => {
    const events: string[] = [];
    const { areas } = areasWith({}, events);
    await areas.systems.applyImport(areas.systems.planImport({ s: 1 }));
    expect(events).toEqual(['systems:applyImport:{"s":1}']);
  });

  it('exports and lists each engine', () => {
    const { areas } = areasWith({});
    expect(areas.campaign.exportState()).toEqual({ marker: 'campaign' });
    expect(areas.systems.backups()).toEqual([{ key: 'systems:respaldo', text: 'systems' }]);
  });

  it('syncs the derived seals through the legacy views, and does nothing when they are absent', () => {
    const events: string[] = [];
    const { areas, replace } = areasWith({});
    expect(() => areas.campaign.syncDerivedSeals()).not.toThrow();
    replace({
      TallerCampaign: { sync: () => events.push('campaign:sync') },
      TallerSystems: { sync: () => events.push('systems:sync') },
    });
    areas.systems.syncDerivedSeals();
    areas.campaign.syncDerivedSeals();
    expect(events).toEqual(['systems:sync', 'campaign:sync']);
  });
});
