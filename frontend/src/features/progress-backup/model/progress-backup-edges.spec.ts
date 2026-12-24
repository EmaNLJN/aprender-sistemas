import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { blankRouteProgress, type GuideData } from '../../../entities/guide';
import { createProgressBackup } from './create-progress-backup';
import type {
  ProgressAreas,
  ResetRefusal,
  SealedArea,
  ServerReset,
  ServerResetResult,
} from './types';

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

describe('resetting with the server', () => {
  const REFUSAL: ResetRefusal = {
    passwordMessages: ['La contraseña no es correcta.'],
    generalMessages: [],
    retryAfterSeconds: null,
    offerReload: false,
    clearPassword: false,
  };

  function backupWith(events: string[], answer: ServerResetResult) {
    const serverReset: ServerReset = async ({ password }) => {
      events.push(`server ${password}`);
      return answer;
    };
    return createProgressBackup({
      guide,
      areas: recordingAreas(events),
      sessionResets: [() => events.push('session')],
      serverReset,
    });
  }

  it('asks the server before touching any area and then resets locally', async () => {
    const events: string[] = [];
    const backup = backupWith(events, { confirmed: true });
    expect(await backup.resetAll({ password: 'secreta' })).toEqual({
      notice: 'Progreso reiniciado. Un nuevo comienzo.',
    });
    expect(events).toEqual([
      'server secreta',
      'route:reset',
      'lab:reset',
      'campaign:reset',
      'systems:reset',
      'session',
    ]);
  });

  it('resolves the refusal and touches no area nor session step', async () => {
    const events: string[] = [];
    const backup = backupWith(events, { confirmed: false, refusal: REFUSAL });
    expect(await backup.resetAll({ password: 'secreta' })).toEqual({ refusal: REFUSAL });
    expect(events).toEqual(['server secreta']);
  });

  it('asks the server with an empty password when no confirmation arrives', async () => {
    const events: string[] = [];
    await backupWith(events, { confirmed: false, refusal: REFUSAL }).resetAll();
    expect(events).toEqual(['server ']);
  });
});
