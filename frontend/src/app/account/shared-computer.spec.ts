import { describe, expect, it } from 'vitest';
import { createMemoryStorage } from '../../features/progress-sync';
import {
  createSharedComputer,
  keepsNoContentCopy,
  type SharedComputerOwners,
} from './shared-computer';

function recordingOwners(): { events: string[]; owners: SharedComputerOwners } {
  const events: string[] = [];
  return {
    events,
    owners: {
      progress: {
        enterSharedMode: async () => {
          events.push('progress space');
        },
        leaveSharedMode: () => {
          events.push('progress choice');
        },
      },
      forgetContentCopy: async () => {
        events.push('content copy');
      },
    },
  };
}

function storageWithChoiceOf(userId: number) {
  const local = createMemoryStorage();
  local.setItem(`taller-v2-compartida:${userId}`, '1');
  return local;
}

describe('createSharedComputer', () => {
  it('clears the progress space and then the content copy (FR-062)', async () => {
    const { events, owners } = recordingOwners();

    await createSharedComputer(owners).enter();

    expect(events).toEqual(['progress space', 'content copy']);
  });

  it('keeps the content copy when the progress space could not be cleared', async () => {
    const { events, owners } = recordingOwners();
    const failing: SharedComputerOwners = {
      ...owners,
      progress: {
        ...owners.progress,
        enterSharedMode: () => Promise.reject(new Error('QuotaExceededError')),
      },
    };

    await expect(createSharedComputer(failing).enter()).rejects.toThrow('QuotaExceededError');

    expect(events).toEqual([]);
  });

  it('remembers that this document left the mode', () => {
    const { events, owners } = recordingOwners();
    const computer = createSharedComputer(owners);
    expect(computer.hasLeft()).toBe(false);

    computer.leave();

    expect(computer.hasLeft()).toBe(true);
    expect(events).toEqual(['progress choice']);
  });
});

describe('keepsNoContentCopy (F11d-1)', () => {
  it('keeps no copy when this account chose the shared computer, before the progress engine boots', () => {
    const local = storageWithChoiceOf(41);

    expect(keepsNoContentCopy({ userId: () => 41, localStorage: () => local })).toBe(true);
  });

  it('keeps the copy for another account of the same browser', () => {
    const local = storageWithChoiceOf(41);

    expect(keepsNoContentCopy({ userId: () => 7, localStorage: () => local })).toBe(false);
  });

  it('keeps the copy when the storage is blocked or there is no account', () => {
    const local = storageWithChoiceOf(41);

    expect(keepsNoContentCopy({ userId: () => 41, localStorage: () => null })).toBe(false);
    expect(keepsNoContentCopy({ userId: () => null, localStorage: () => local })).toBe(false);
  });
});
