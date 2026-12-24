import { render } from '@testing-library/react';
import { afterAll, beforeAll } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import type { GuideData, RouteStore } from '../../../entities/guide';
import type { StorageLike } from '../../../shared/lib/versioned-storage';
import MethodPage from './MethodPage';
import { ProgressBackupDouble } from './progress-backup-double';

export const guide = curriculum.guide as unknown as GuideData;

export interface RecordingStorage extends StorageLike {
  readonly items: Map<string, string>;
  readonly events: string[];
  failWrites: boolean;
}

export function memoryStorage(initial: Record<string, string>): RecordingStorage {
  const items = new Map(Object.entries(initial));
  const events: string[] = [];
  const storage: RecordingStorage = {
    items,
    events,
    failWrites: false,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      if (storage.failWrites) throw new Error('quota exceeded');
      events.push(`save ${key}`);
      items.set(key, value);
    },
    removeItem: (key) => void items.delete(key),
  };
  return storage;
}

export interface MethodRig {
  readonly store: RouteStore;
  readonly storage: RecordingStorage;
  readonly backup: ProgressBackupDouble;
  readonly events: string[];
}

export function renderMethod(
  store: RouteStore,
  storage: RecordingStorage,
  configure: (backup: ProgressBackupDouble) => void = () => undefined,
): MethodRig & ReturnType<typeof render> {
  const events = storage.events;
  const backup = new ProgressBackupDouble();
  configure(backup);
  const view = render(
    <MethodPage
      sources={guide.sources}
      progressBackup={backup}
      store={store}
      notify={(message) => events.push(`notify ${message}`)}
      reloadDocument={() => events.push('reload')}
      redraw={() => events.push('redraw')}
    />,
  );
  return { ...view, store, storage, backup, events };
}

export function methodOpener(createStore: () => RouteStore) {
  return (
    stored: Record<string, string> = {},
    configure?: (backup: ProgressBackupDouble) => void,
  ) => {
    const storage = memoryStorage(stored);
    const store = createStore();
    store.open(guide, { storage });
    return renderMethod(store, storage, configure);
  };
}

// jsdom implements neither showModal() nor close() (ADR 0008).
export function stubDialogElement(): void {
  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      if (!this.open) return;
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });

  afterAll(() => {
    HTMLDialogElement.prototype.showModal = realShowModal;
    HTMLDialogElement.prototype.close = realClose;
  });
}
