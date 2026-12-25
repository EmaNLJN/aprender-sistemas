import { useStore } from 'zustand';
import {
  countCompletedSteps,
  routeStore,
  trackSteps,
  type GuideData,
  type GuideLanguage,
  type RouteStore,
} from '../../entities/guide';
import type { ProgressSync } from '../../features/progress-sync';

export interface RouteSummary {
  readonly language: GuideLanguage;
  readonly done: number;
  readonly total: number;
  readonly percent: number;
  readonly keptInBrowser: boolean;
}

export function openRoute(guide: GuideData): string {
  routeStore.open(guide);
  return routeStore.loadWarning();
}

export function currentLanguage(): GuideLanguage {
  return routeStore.getProgress().language;
}

export function setLanguageInMemory(language: GuideLanguage): void {
  routeStore.getProgress().language = language;
}

export function saveRoute(): void {
  routeStore.save();
}

function summarizeRoute(guide: GuideData, store: RouteStore): RouteSummary {
  const { language, completed } = store.getProgress();
  const steps = trackSteps(guide.tracks[language]);
  const done = countCompletedSteps(steps, completed);
  return {
    language,
    done,
    total: steps.length,
    percent: Math.round((done / steps.length) * 100),
    keptInBrowser: store.storageAvailable(),
  };
}

// Null before the shell stage opens the store, which throws until then.
export function useRouteSummary(
  guide: GuideData | null,
  sync: Pick<ProgressSync, 'state'>,
  store: RouteStore = routeStore,
): RouteSummary | null {
  useStore(store.changes, (state) => state.revision);
  // D1c can take the progress out of the browser without a write of the route.
  useStore(sync.state, (state) => state.mode);
  return guide === null ? null : summarizeRoute(guide, store);
}
