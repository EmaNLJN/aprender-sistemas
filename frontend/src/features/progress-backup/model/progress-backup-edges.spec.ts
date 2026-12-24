import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { blankRouteProgress, type GuideData } from '../../../entities/guide';
import { createProgressBackup } from './create-progress-backup';
import type { ProgressAreas, SealedArea } from './types';

const guide = curriculum.guide as unknown as GuideData;

function recordingAreas(events: string[]): ProgressAreas {
  const section = (name: string): SealedArea => ({
    exportState: () => undefined,
    planImport: () => {
      events.push(`${name}:planImport`);
      return { lossy: false };
    },
    applyImport: () => {
      events.push(`${name}:applyImport`);
      return true;
    },
    reset: () => {
      events.push(`${name}:reset`);
      return true;
    },
    backups: () => [],
    syncDerivedSeals: () => events.push(`${name}:sync`),
  });
  let route = blankRouteProgress();
  return {
    route: {
      getProgress: () => route,
      applyImport: (plan) => {
        events.push('route:applyImport');
        route = plan.state;
        return true;
      },
      reset: () => {
        events.push('route:reset');
        return true;
      },
      backups: () => [],
    },
    lab: section('lab'),
    campaign: section('campaign'),
    systems: section('systems'),
  };
}

describe('importing a copy without sections', () => {
  it('plans and applies only the route, and still syncs the derived seals', async () => {
    const events: string[] = [];
    const backup = createProgressBackup({
      guide,
      areas: recordingAreas(events),
      sessionResets: [],
    });
    const plan = backup.planImport(JSON.stringify({ version: 1, completed: ['rust-ownership'] }));
    expect(await backup.applyImport(plan)).toEqual({
      notice: 'Copia importada y combinada con tu avance actual.',
    });
    expect(events).toEqual(['route:applyImport', 'systems:sync', 'campaign:sync']);
  });
});
