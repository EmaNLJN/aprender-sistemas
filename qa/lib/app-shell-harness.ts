import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  loadAppShell,
  loadGuideContent,
  type AppShellModule,
  type AppShellRouteStore,
  type ShellProgressBackup,
} from './legacy-sources.ts';
import { APP_ADAPTER_METHODS, APP_ADAPTER_NAMES, type AdapterName } from './app-adapters.ts';
import { FakeBlob, FakeElement } from './fake-dom.ts';

export const STORAGE_KEY = 'taller-learning-v1';
export const BACKUP_KEY = 'taller-learning-v1:respaldo';
const FIXED_NOW = '2026-03-04T05:06:07.000Z';

export interface Timer {
  callback: () => void;
  delay: number;
}

export interface Harness {
  context: vm.Context;
  elements: Record<string, FakeElement>;
  calls: string[];
  blobs: FakeBlob[];
  revoked: string[];
  timers: Timer[];
  storage: Map<string, string>;
  downloads: FakeElement[];
  toast(): string;
  languageButtons: FakeElement[];
  viewLinks: FakeElement[];
  storedState(): Record<string, unknown>;
  intervalCount(): number;
  listenerCount(): number;
  shell: AppShellModule | null;
  writeNote(field: 'learned' | 'next', value: string): void;
  resetRoute(): void;
}

export type ModuleKey = 'lab' | 'campaign' | 'systems';

export interface HarnessOptions {
  hash?: string;
  search?: string;
  stored?: unknown;
  storedRaw?: string;
  blocked?: boolean;
  // Lecturas válidas pero setItem lanza (cuota llena, modo privado).
  writesBlocked?: boolean;
  backup?: string;
  // Claves extra del almacenamiento (por ejemplo, las demás ranuras de respaldo).
  extraStorage?: Record<string, string>;
  warnings?: Partial<Record<ModuleKey, string>>;
}

const ids = [
  'main',
  'save-label',
  'toast',
  'sidebar-language',
  'sidebar-completed',
  'sidebar-percent',
  'sidebar-progress',
  'resource-count',
  'export-progress',
];

// Datos controlados que devuelven los adaptadores al exportar.
export const labExport = { version: 1, marker: 'lab', records: {} };
export const campaignExport = { version: 1, marker: 'campaign', xp: 30 };
export const systemsExport = { version: 1, marker: 'systems', workshops: {} };

// Los fakes salen de la lista única de métodos que app.js consume (qa/lib/app-adapters.ts):
// cada método registra su llamada como `Adaptador.método` y devuelve lo que fije `behaviors`.
type Behavior = (...args: unknown[]) => unknown;

function fakeAdapters(
  record: (name: string) => void,
  options: HarnessOptions,
): Record<AdapterName, Record<string, Behavior>> {
  const behaviors: Partial<Record<AdapterName, Record<string, Behavior>>> = {
    TallerLab: {
      exportState: () => labExport,
      loadWarning: () => options.warnings?.lab ?? '',
      getExercises: () => [],
    },
    TallerSystems: { init: () => ({ loadWarning: options.warnings?.systems ?? '' }) },
    TallerCampaignEngine: {
      init: () => ({ loadWarning: options.warnings?.campaign ?? '' }),
      exportState: () => campaignExport,
    },
    TallerSystemsEngine: { exportState: () => systemsExport },
  };
  const fakes = {} as Record<AdapterName, Record<string, Behavior>>;
  for (const name of APP_ADAPTER_NAMES) {
    const prefix = name.replace(/^Taller/, '');
    fakes[name] = {};
    for (const method of APP_ADAPTER_METHODS[name]) {
      fakes[name][method] = (...args) => {
        record(`${prefix}.${method}`);
        return behaviors[name]?.[method]?.(...args);
      };
    }
  }
  return fakes;
}

// Contenido inicial del almacenamiento: el recorrido, un respaldo y las claves extra.
function initialStorage(options: HarnessOptions): Map<string, string> {
  const storage = new Map<string, string>();
  if (options.stored !== undefined) storage.set(STORAGE_KEY, JSON.stringify(options.stored));
  if (options.storedRaw !== undefined) storage.set(STORAGE_KEY, options.storedRaw);
  if (options.backup !== undefined) storage.set(BACKUP_KEY, options.backup);
  for (const [key, text] of Object.entries(options.extraStorage ?? {})) storage.set(key, text);
  return storage;
}

export function createHarness(options: HarnessOptions = {}): Harness {
  const elements: Record<string, FakeElement> = {};
  for (const id of ids) elements[id] = new FakeElement('div', id);
  elements['skip-link'] = new FakeElement('a');
  const languageButtons = ['rust', 'go'].map((language) => {
    const button = new FakeElement('button');
    button.dataset.language = language;
    return button;
  });
  const viewLinks = ['recorrido', 'proyecto'].map((view) => {
    const link = new FakeElement('a');
    link.dataset.view = view;
    return link;
  });
  const body = new FakeElement('body');
  const downloads: FakeElement[] = [];
  const blobs: FakeBlob[] = [];
  const revoked: string[] = [];
  const timers: Timer[] = [];
  const calls: string[] = [];
  const storage = initialStorage(options);
  const counters = { intervals: 0, windowListeners: 0 };

  const query = (selector: string): FakeElement | null => {
    if (selector.startsWith('#')) return elements[selector.slice(1)] ?? null;
    if (selector === '.skip-link') return elements['skip-link'] ?? null;
    return null;
  };
  const queryAll = (selector: string): FakeElement[] => {
    if (selector === '[data-language]') return languageButtons;
    if (selector === '[data-view]') return viewLinks;
    return [];
  };
  const document = {
    body,
    activeElement: null,
    querySelector: query,
    querySelectorAll: queryAll,
    getElementById: (id: string) => elements[id] ?? null,
    createElement: (tag: string) => {
      const element = new FakeElement(tag);
      if (tag === 'a') downloads.push(element);
      return element;
    },
  };

  class FixedDate extends Date {
    constructor(...args: [] | [string | number | Date]) {
      if (args.length === 0) super(FIXED_NOW);
      else super(args[0] as string);
    }
    static override now(): number {
      return new Date(FIXED_NOW).getTime();
    }
  }
  class FakeURL extends URL {
    static createObjectURL(blob: unknown): string {
      blobs.push(blob as FakeBlob);
      return `blob:fake-${blobs.length}`;
    }
    static revokeObjectURL(url: string): void {
      revoked.push(url);
    }
  }

  const location = {
    search: options.search ?? '',
    hash: options.hash ?? '',
    href: `http://taller.test/${options.search ?? ''}${options.hash ?? ''}`,
  };
  const record = (name: string): void => void calls.push(name);
  const context = {
    URL: FakeURL,
    URLSearchParams,
    Blob: FakeBlob,
    Date: FixedDate,
    document,
    location,
    localStorage: {
      getItem: (key: string) => {
        if (options.blocked) throw new Error('almacenamiento bloqueado');
        return storage.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (options.blocked || options.writesBlocked) throw new Error('almacenamiento bloqueado');
        storage.set(key, String(value));
      },
      removeItem: (key: string) => {
        if (options.blocked || options.writesBlocked) throw new Error('almacenamiento bloqueado');
        storage.delete(key);
      },
    },
    console,
    history: { replaceState: () => undefined },
    navigator: {},
    setTimeout: (callback: () => void, delay: number) => timers.push({ callback, delay }),
    clearTimeout: () => undefined,
    setInterval: () => counters.intervals++,
    clearInterval: () => undefined,
    addEventListener: () => counters.windowListeners++,
    scrollTo: () => undefined,
    ...fakeAdapters(record, options),
  } as Record<string, unknown>;
  context.window = context;
  vm.createContext(context);
  loadGuideContent(context);
  const harness: Harness = {
    context,
    elements,
    calls,
    blobs,
    revoked,
    timers,
    storage,
    downloads,
    languageButtons,
    viewLinks,
    toast: () => elements['toast']?.textContent ?? '',
    storedState: () => JSON.parse(storage.get(STORAGE_KEY) ?? 'null') as Record<string, unknown>,
    intervalCount: () => counters.intervals,
    listenerCount: () =>
      [...Object.values(elements), ...languageButtons, ...viewLinks].reduce(
        (sum, element) =>
          sum + [...element.listeners.values()].reduce((count, item) => count + item.length, 0),
        counters.windowListeners,
      ),
    shell: null,
    writeNote(field, value) {
      const store = shellOf(harness).routeStore;
      const progress = store.getProgress();
      progress.notes[progress.language][field] = value;
      store.save();
    },
    resetRoute() {
      shellOf(harness).routeStore.reset();
    },
  };
  return harness;
}

export interface LoadedHarness extends Harness {
  routeStore: AppShellRouteStore;
  // The library page saves this way: routeStore.toggleMark('favorites', id).
  toggleFavorite(id: string): void;
}

function shellOf(harness: Harness): AppShellModule {
  assert.ok(harness.shell, 'el shell todavía no arrancó: usá buildHarness o startShell');
  return harness.shell;
}

// The reset steps of the real assembly are imported modules that no scenario observes.
function progressBackupFor(harness: Harness, shell: AppShellModule): ShellProgressBackup {
  const context = harness.context;
  return shell.createProgressBackup({
    guide: context['GUIDE_DATA'],
    areas: shell.createProgressAreas({
      route: shell.routeStore,
      lab: context['TallerLab'],
      campaign: context['TallerCampaignEngine'],
      systems: context['TallerSystemsEngine'],
    }),
    sessionResets: [],
  });
}

export function startShell(harness: Harness): ShellProgressBackup {
  const shell = loadAppShell(harness.context);
  harness.shell = shell;
  const progressBackup = progressBackupFor(harness, shell);
  shell.startApp(progressBackup);
  return progressBackup;
}

export function buildHarness(options: HarnessOptions = {}): LoadedHarness {
  const harness = createHarness(options);
  startShell(harness);
  const { routeStore } = shellOf(harness);
  return {
    ...harness,
    routeStore,
    toggleFavorite(id) {
      routeStore.toggleMark('favorites', id);
    },
  };
}

export async function exportedProgress(harness: Harness): Promise<Record<string, unknown>> {
  const before = harness.blobs.length;
  await harness.elements['export-progress']?.dispatch('click');
  const blob = harness.blobs[before];
  assert.ok(blob, 'la exportación no creó un Blob');
  return JSON.parse(blob.text) as Record<string, unknown>;
}
