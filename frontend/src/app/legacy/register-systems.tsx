import { createRoot, type Root } from 'react-dom/client';
import type { Exercise } from '../../entities/exercise';
import { mergeModelGroups } from '../../entities/systems-simulation';
import type {
  SystemsInitResult,
  SystemsSyncResult,
  SystemsWorkshop,
} from '../../entities/systems-workshop';
import {
  SystemsPage,
  resetSimulations,
  type SystemsModelRegistry,
  type SystemsWorkshopView,
} from '../../pages/systems';
import { stop } from '../../shared/lib/celebration';
import { UrlStateProvider, startUrlStateSync } from './url-state';

interface SystemsLab {
  getExercises(): Exercise[];
  exportState(): unknown;
}

interface SystemsPackage {
  workshops: SystemsWorkshop[];
  models: object;
}

type Toast = (message: string) => void;

interface TallerSystemsAdapter {
  init(): SystemsInitResult;
  sync(): SystemsSyncResult;
  mount(host: HTMLElement | null, lang: string, toast: Toast): void;
  unmount(): void;
  resetSimulations(): void;
}

declare global {
  interface Window {
    TallerSystems: TallerSystemsAdapter;
  }
}

const engine = window.TallerSystemsEngine;
let models: SystemsModelRegistry = {};
let root: Root | null = null;

function lab(): SystemsLab {
  return window.TallerLab as unknown as SystemsLab;
}

function packages(): SystemsPackage[] {
  const sources: SystemsPackage[] = [
    window.SYSTEMS_PC,
    window.SYSTEMS_LOWLEVEL,
    window.SYSTEMS_INFRA,
    window.SYSTEMS_PLAY,
  ];
  return sources.filter(Boolean);
}

function workshops(): SystemsWorkshop[] {
  return packages().flatMap((source) => source.workshops);
}

function refresh(): SystemsSyncResult {
  return engine.refreshFromLab(lab().exportState());
}

function sync(): SystemsSyncResult {
  return engine.syncLab(lab().exportState());
}

function init(): SystemsInitResult {
  models = mergeModelGroups(packages().map((source) => source.models)) as SystemsModelRegistry;
  return engine.init({ workshops: workshops(), models, exercises: lab().getExercises() });
}

function unmount(): void {
  root?.unmount();
  root = null;
  stop();
}

function mount(host: HTMLElement | null, lang: string, toast: Toast): void {
  unmount();
  if (!host) return;
  const language = lang === 'go' ? 'go' : 'rust';
  startUrlStateSync();
  refresh();
  root = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar Sistemas.', error);
    },
  });
  root.render(
    <UrlStateProvider>
      <SystemsPage
        language={language}
        models={models}
        exercises={lab().getExercises()}
        notify={toast}
        downloadKit={(workshop: SystemsWorkshopView) =>
          window.TallerProjectKit.download(workshop, language)
        }
        scrollToTop={() => host.scrollIntoView({ block: 'start' })}
      />
    </UrlStateProvider>,
  );
}

window.TallerSystems = {
  init,
  sync,
  mount,
  unmount,
  resetSimulations,
};
