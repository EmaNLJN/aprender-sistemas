import type { RouteStore } from '../../../entities/guide';

export type NoteField = 'learned' | 'next';

export function writeNote(store: RouteStore, field: NoteField, value: string): boolean {
  const progress = store.getProgress();
  progress.notes[progress.language][field] = value;
  store.save();
  return store.storageAvailable();
}
