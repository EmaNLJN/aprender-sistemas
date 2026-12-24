import {
  CAMPAIGN_PROGRESS_KEY,
  campaignEngine,
  type CampaignImportPlan,
} from '../../entities/campaign';
import { LAB_PROGRESS_KEY, labStore } from '../../entities/exercise';
import { ROUTE_PROGRESS_KEY, routeStore } from '../../entities/guide';
import {
  SYSTEMS_PROGRESS_KEY,
  systemsEngine,
  type SystemsImportPlan,
} from '../../entities/systems-workshop';
import type { AreaStore, ProgressSnapshot, ProgressStores } from '../../features/progress-sync';
import { cloneJson } from '../../shared/lib/clone-json';
import { isPlainObject } from '../../shared/lib/is-plain-object';
import { watchMerge } from '../../shared/lib/progress-storage';
import { secureBackup, type StorageLike } from '../../shared/lib/versioned-storage';

export interface OpenableArea<S> {
  readonly key: string;
  readOpen(): S;
  applyOpen(state: S): void;
  subscribe(listener: () => void): () => void;
}

// What was saved, with the shape of the blank state: the parser of the store runs later, when it opens.
function shapedLike(blank: unknown, saved: unknown): unknown {
  if (Array.isArray(blank)) return Array.isArray(saved) ? saved : blank;
  if (blank === null) return saved ?? null;
  if (!isPlainObject(blank)) return typeof saved === typeof blank ? saved : blank;
  if (!isPlainObject(saved)) return blank;
  const fields = Object.entries(blank).map(([name, value]) => [
    name,
    shapedLike(value, saved[name]),
  ]);
  return { ...saved, ...Object.fromEntries(fields) };
}

// Before the views open a store, D1c reads and writes its key in the account space; once it is
// open, it goes through the store, so no second instance ever touches the key (FR-061).
export function areaStore<S>(
  area: OpenableArea<S>,
  space: StorageLike,
  blank: () => S,
): AreaStore<S> {
  function isOpen(): boolean {
    try {
      area.readOpen();
      return true;
    } catch {
      return false;
    }
  }

  function storedText(): string | null {
    try {
      return space.getItem(area.key);
    } catch {
      return null;
    }
  }

  function readable(text: string): S | null {
    try {
      const value: unknown = JSON.parse(text);
      return isPlainObject(value) && value.version === 1 ? (shapedLike(blank(), value) as S) : null;
    } catch {
      return null;
    }
  }

  function stored(): S {
    const text = storedText();
    return (text === null ? null : readable(text)) ?? blank();
  }

  return {
    isOpen,
    read: () => (isOpen() ? cloneJson(area.readOpen()) : stored()),
    apply(state) {
      if (isOpen()) {
        area.applyOpen(cloneJson(state));
        return;
      }
      const text = JSON.stringify(state);
      const current = storedText();
      if (current === text || (current === null && text === JSON.stringify(blank()))) return;
      // ADR 0003: what cannot be read is backed up before anything is written over it.
      const unreadable = current !== null && readable(current) === null;
      if (unreadable && secureBackup(space, area.key, current) === null) return;
      try {
        space.setItem(area.key, text);
      } catch {
        // Blocked writes: the store opens in memory and the projection comes back on the next photo.
      }
    },
    subscribe: (listener) => area.subscribe(listener),
    beforeMerge: (listener) => watchMerge(area.key, (own) => listener(own as S)),
  };
}

export function progressStores(space: StorageLike, blank: () => ProgressSnapshot): ProgressStores {
  return {
    route: areaStore(
      {
        key: ROUTE_PROGRESS_KEY,
        readOpen: () => routeStore.getProgress(),
        applyOpen: (state) => routeStore.applyImport({ state, lossy: false }),
        subscribe: (listener) => routeStore.changes.subscribe(() => listener()),
      },
      space,
      () => blank().route,
    ),
    lab: areaStore(
      {
        key: LAB_PROGRESS_KEY,
        readOpen: () => labStore.getProgress(),
        applyOpen: (state) => labStore.applyImport({ state, lossy: false }),
        subscribe: (listener) => labStore.changes.subscribe(() => listener()),
      },
      space,
      () => blank().lab,
    ),
    campaign: areaStore(
      {
        key: CAMPAIGN_PROGRESS_KEY,
        readOpen: () => campaignEngine.exportState() as ProgressSnapshot['campaign'],
        applyOpen: (state) =>
          campaignEngine.applyImport({ state, lossy: false } as CampaignImportPlan),
        subscribe: (listener) => campaignEngine.changes.subscribe(() => listener()),
      },
      space,
      () => blank().campaign,
    ),
    systems: areaStore(
      {
        key: SYSTEMS_PROGRESS_KEY,
        readOpen: () => systemsEngine.exportState() as ProgressSnapshot['systems'],
        applyOpen: (state) =>
          systemsEngine.applyImport({ state, lossy: false } as SystemsImportPlan),
        subscribe: (listener) => systemsEngine.changes.subscribe(() => listener()),
      },
      space,
      () => blank().systems,
    ),
  };
}
