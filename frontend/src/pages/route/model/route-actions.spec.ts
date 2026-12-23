import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { createRouteStore, type GuideData, type RouteStore } from '../../../entities/guide';
import type { StorageLike } from '../../../shared/lib/versioned-storage';
import { answerQuiz, chooseMinutes, toggleStep } from './route-actions';

const KEY = 'taller-learning-v1';
const ROUTE_KEYS = [
  'version',
  'language',
  'completed',
  'milestones',
  'favorites',
  'quizAnswers',
  'notes',
  'minutes',
];

interface RecordingStorage extends StorageLike {
  items: Map<string, string>;
  writes: string[];
}

function recordingStorage(initial: Record<string, string> = {}): RecordingStorage {
  const items = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    items,
    writes,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      writes.push(key);
      items.set(key, value);
    },
    removeItem: (key) => void items.delete(key),
  };
}

function openStore(storage: StorageLike): RouteStore {
  const store = createRouteStore();
  store.open(curriculum.guide as GuideData, { storage });
  return store;
}

function saved(storage: RecordingStorage): Record<string, unknown> {
  return JSON.parse(storage.items.get(KEY) ?? '{}') as Record<string, unknown>;
}

describe('the writes of the route page', () => {
  it('toggleStep marks a step with one write, one revision and the keys of today', () => {
    const storage = recordingStorage();
    const store = openStore(storage);
    toggleStep(store, 'rust-first-session');
    expect(storage.writes).toEqual([KEY]);
    expect(store.changes.getState().revision).toBe(1);
    expect(saved(storage).completed).toEqual(['rust-first-session']);
    expect(Object.keys(saved(storage))).toEqual(ROUTE_KEYS);
  });

  it('toggleStep unmarks a marked step and a new store reads it back', () => {
    const storage = recordingStorage();
    const store = openStore(storage);
    toggleStep(store, 'rust-first-session');
    toggleStep(store, 'rust-ownership');
    toggleStep(store, 'rust-first-session');
    expect(storage.writes).toEqual([KEY, KEY, KEY]);
    expect(openStore(storage).getProgress().completed).toEqual(['rust-ownership']);
  });

  it('answerQuiz keeps the chosen option with one write', () => {
    const storage = recordingStorage();
    answerQuiz(openStore(storage), 'rust-errors', 2);
    expect(storage.writes).toEqual([KEY]);
    expect(saved(storage).quizAnswers).toEqual({ 'rust-errors': 2 });
  });

  it('chooseMinutes keeps the duration with one write', () => {
    const storage = recordingStorage();
    chooseMinutes(openStore(storage), 45);
    expect(storage.writes).toEqual([KEY]);
    expect(saved(storage).minutes).toBe(45);
  });

  it('KNOWN DEFECT chooseMinutes writes again when the duration does not change (spec F9, FR-020)', () => {
    const storage = recordingStorage();
    chooseMinutes(openStore(storage), 25);
    expect(storage.writes).toEqual([KEY]);
  });
});
