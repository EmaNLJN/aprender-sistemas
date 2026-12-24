import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { createRouteStore, type GuideData, type RouteStore } from '../../../entities/guide';
import type { StorageLike } from '../../../shared/lib/versioned-storage';
import { writeNote } from './write-note';

const guide = curriculum.guide as unknown as GuideData;
const KEY = 'taller-learning-v1';

function openStore(
  stored: unknown,
  failWrites = false,
): { store: RouteStore; writes: string[]; items: Map<string, string> } {
  const items = new Map<string, string>([[KEY, JSON.stringify(stored)]]);
  const writes: string[] = [];
  const storage: StorageLike = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      if (failWrites) throw new Error('quota exceeded');
      writes.push(key);
      items.set(key, value);
    },
    removeItem: (key) => void items.delete(key),
  };
  const store = createRouteStore();
  store.open(guide, { storage });
  return { store, writes, items };
}

const GO_ROUTE = {
  version: 1,
  language: 'go',
  completed: [],
  milestones: [],
  favorites: [],
  quizAnswers: {},
  notes: { rust: { learned: 'de Rust', next: '' }, go: { learned: '', next: '' } },
  minutes: 25,
};

describe('writeNote', () => {
  it('writes the field of the active language once and keeps the other notes', () => {
    const { store, writes, items } = openStore(GO_ROUTE);
    expect(writeNote(store, 'next', 'escribir un test')).toBe(true);
    expect(writes).toEqual([KEY]);
    const saved = JSON.parse(items.get(KEY) ?? 'null') as typeof GO_ROUTE;
    expect(saved.notes).toEqual({
      rust: { learned: 'de Rust', next: '' },
      go: { learned: '', next: 'escribir un test' },
    });
  });

  it('answers false when the storage cannot write', () => {
    const { store } = openStore(GO_ROUTE, true);
    expect(writeNote(store, 'learned', 'a')).toBe(false);
    expect(store.getProgress().notes.go.learned).toBe('a');
  });
});
