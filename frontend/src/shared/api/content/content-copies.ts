import { createIndexedDbCopyStore } from './indexeddb-copy-store';

const COPY_LIMIT_MS = 3_000;

export const contentCopies = /* @__PURE__ */ createIndexedDbCopyStore({
  factory: () => globalThis.indexedDB,
  limitMs: COPY_LIMIT_MS,
});

export async function forgetContentCopy(): Promise<void> {
  await contentCopies.clear();
}
