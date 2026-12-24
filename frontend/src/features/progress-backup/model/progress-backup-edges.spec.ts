import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import type { GuideData } from '../../../entities/guide';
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
  const area = (name: string): SealedArea => ({
    exportState: () => undefined,
    planImport: () => ({ lossy: false }),
    applyImport: () => true,
    reset: () => {
      events.push(`${name}:reset`);
      return true;
    },
    backups: () => [],
    syncDerivedSeals: () => undefined,
  });
  return {
    route: {
      getProgress: () => {
        throw new Error('resetting must not read the route');
      },
      applyImport: () => true,
      reset: area('route').reset as () => boolean,
      backups: () => [],
    },
    lab: area('lab'),
    campaign: area('campaign'),
    systems: area('systems'),
  };
}

describe('resetting with the server', () => {
  const REFUSAL: ResetRefusal = {
    passwordMessages: ['El email o la contraseña no son correctos.'],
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
