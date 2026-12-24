import { describe, expect, it } from 'vitest';
import type { CampaignImportPlan, CampaignLabState } from '../../entities/campaign';
import type { RouteArea, SectionPlan } from '../../features/progress-backup';
import { createProgressAreas, type EngineProgress, type LabProgress } from './progress-areas';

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
    syncLab: (labState) => events.push(`${name}:syncLab:${JSON.stringify(labState)}`),
  };
}

function laboratory(events: string[]): LabProgress<CampaignImportPlan> {
  let records = 'before';
  return {
    exportState: () => ({ records }) as unknown as CampaignLabState,
    planImport: (raw) => ({ state: raw, lossy: false }) as unknown as CampaignImportPlan,
    applyImport: (plan) => {
      records = (plan as unknown as { state: string }).state;
      events.push(`lab:applyImport:${records}`);
      return true;
    },
    reset: () => false,
    backups: () => [{ key: 'taller-laboratorio-v1:respaldo', text: 'x' }],
  };
}

const route = { name: 'route' } as unknown as RouteArea;

function areasWith(events: string[] = [], removed: { campaign?: boolean | Promise<boolean> } = {}) {
  return createProgressAreas({
    route,
    lab: laboratory(events),
    campaign: engine('campaign', events, removed.campaign),
    systems: engine('systems', events),
  });
}

describe('createProgressAreas', () => {
  it('passes the route store through', () => {
    expect(areasWith().route).toBe(route);
  });

  it('exports, plans, applies, lists and resets the laboratory', async () => {
    const events: string[] = [];
    const { lab } = areasWith(events);
    expect(lab.exportState()).toEqual({ records: 'before' });
    await lab.applyImport(lab.planImport('after'));
    expect(events).toEqual(['lab:applyImport:after']);
    expect(lab.backups()).toEqual([{ key: 'taller-laboratorio-v1:respaldo', text: 'x' }]);
    expect(lab.reset()).toBe(false);
  });

  it('resolves the removed flag of each engine reset, also when the engine answers later', async () => {
    const synchronous = areasWith([], { campaign: false });
    expect(await synchronous.campaign.reset()).toBe(false);
    const asynchronous = areasWith([], { campaign: Promise.resolve(true) });
    expect(await asynchronous.campaign.reset()).toBe(true);
    expect(await asynchronous.systems.reset()).toBe(true);
  });

  it('applies to each engine the plan it computed', async () => {
    const events: string[] = [];
    const areas = areasWith(events);
    await areas.systems.applyImport(areas.systems.planImport({ s: 1 }));
    expect(events).toEqual(['systems:applyImport:{"s":1}']);
  });

  it('exports and lists each engine', () => {
    const areas = areasWith();
    expect(areas.campaign.exportState()).toEqual({ marker: 'campaign' });
    expect(areas.systems.backups()).toEqual([{ key: 'systems:respaldo', text: 'systems' }]);
  });

  it('syncs the derived seals with the laboratory as it is when they are synced', async () => {
    const events: string[] = [];
    const areas = areasWith(events);
    await areas.lab.applyImport(areas.lab.planImport('imported'));
    areas.systems.syncDerivedSeals();
    areas.campaign.syncDerivedSeals();
    expect(events.slice(1)).toEqual([
      'systems:syncLab:{"records":"imported"}',
      'campaign:syncLab:{"records":"imported"}',
    ]);
  });
});
