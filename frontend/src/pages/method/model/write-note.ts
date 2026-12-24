// write-note.ts
import type { RouteStore } from '../../../entities/guide';

export type NoteField = 'learned' | 'next';

export const writeNote: (store: RouteStore, field: NoteField, value: string) => boolean = () => {
  throw new Error('not implemented');
};
