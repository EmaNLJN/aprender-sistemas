import type { ContentCopy, ContentCopyStore } from './content-copy';

export const COPY_DATABASE = 'taller-contenido';
export const COPY_DATABASE_VERSION = 1;
export const COPY_OBJECT_STORE = 'copia';
export const COPY_KEY = 'ultima';

export interface IndexedDbCopyStoreOptions {
  readonly factory: () => IDBFactory | undefined;
  readonly limitMs: number;
}

export const createIndexedDbCopyStore: (
  options: IndexedDbCopyStoreOptions,
) => ContentCopyStore = () => {
  throw new Error('not implemented');
};
