import { act, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../build/curriculum.json';
import curriculumIds from '../../../../qa/fixtures/curriculum-ids.json';
import type { CampaignConfig } from '../../entities/campaign';
import type { Exercise } from '../../entities/exercise';

const LAB_KEY = 'taller-laboratorio-v1';
const EXERCISES = [
  ...curriculum.lab.rust,
  ...curriculum.quests.rust,
  ...curriculum.lab.go,
  ...curriculum.quests.go,
  ...curriculum.cores.lowlevel,
  ...curriculum.cores.infra,
  ...curriculum.cores.play,
  ...curriculum.cores.pc,
] as unknown as Exercise[];
const BEFORE_THE_RUST_BOSS = ['rust-02', 'rust-06', 'rust-22', 'rust-101', 'rust-102'];

const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
let currentHost: HTMLElement | undefined;

interface LabAdapter {
  init(): void;
  mount(host: HTMLElement, language: string, toast: (message: string) => void): void;
  unmount(): void;
  reset(): boolean;
  exportState(): { records: Record<string, unknown> };
}

// register-project-kit declares a narrower window.TallerLab: the two methods it reads.
const adapter = () => (window as unknown as { TallerLab?: LabAdapter }).TallerLab;

function passedRecords(ids: readonly string[]) {
  const passed = (id: string) => ({
    solvedAt: 100,
    predictionCorrect: true,
    result: {
      success: true,
      code: 'fn main() {}',
      tests: EXERCISES.find((exercise) => exercise.id === id)!.tests.map((item) => ({
        id: item.id,
        passed: true,
      })),
    },
  });
  return Object.fromEntries(ids.map((id) => [id, passed(id)]));
}

async function loadAdapter(solvedIds: readonly string[] = []) {
  vi.resetModules();
  Element.prototype.scrollIntoView = vi.fn();
  const items = new Map<string, string>();
  if (solvedIds.length) {
    items.set(
      LAB_KEY,
      JSON.stringify({ version: 1, records: passedRecords(solvedIds), selected: {} }),
    );
  }
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
  const fetch = vi.fn(() => Promise.reject(new TypeError('offline')));
  vi.stubGlobal('fetch', fetch);
  vi.doMock('../content/content', () => ({
    getContent: () => curriculum,
  }));
  const { campaignEngine } = await import('../../entities/campaign');
  const { systemsEngine } = await import('../../entities/systems-workshop');
  const { mergeModelGroups } = await import('../../entities/systems-simulation');
  const stored = items.get(LAB_KEY);
  campaignEngine.init(
    { exercises: EXERCISES, worlds: curriculum.campaign } as unknown as CampaignConfig,
    stored ? JSON.parse(stored) : null,
  );
  // The four Systems adapters publish the catalogs, the models and the cores, as at boot.
  await import('./register-systems-lowlevel');
  await import('./register-systems-infra');
  await import('./register-systems-play');
  await import('./register-systems-pc');
  const packages = [
    window.SYSTEMS_PC,
    window.SYSTEMS_LOWLEVEL,
    window.SYSTEMS_INFRA,
    window.SYSTEMS_PLAY,
  ];
  systemsEngine.init({
    workshops: packages.flatMap((source) => source.workshops),
    models: mergeModelGroups(packages.map((source) => source.models)),
    exercises: EXERCISES,
  } as unknown as Parameters<typeof systemsEngine.init>[0]);
  Object.assign(window, {
    TallerCampaignEngine: campaignEngine,
    TallerSystemsEngine: systemsEngine,
    RUST_LAB: curriculum.lab.rust,
    GO_LAB: curriculum.lab.go,
    RUST_QUESTS: curriculum.quests.rust,
    GO_QUESTS: curriculum.quests.go,
  });
  await import('./register-lab');
  const api = await import('./lab-api');
  adapter()!.init();
  const host = document.createElement('div');
  document.body.append(host);
  currentHost = host;
  const toast = vi.fn<(message: string) => void>();
  const open = (query: string, language = 'rust') => {
    history.replaceState(null, '', `/${query}#laboratorio`);
    act(() => adapter()!.mount(host, language, toast));
    return host.querySelector('.quest-lab-context');
  };
  return { api, host, toast, fetch, open };
}

afterEach(() => {
  try {
    act(() => adapter()?.unmount());
  } finally {
    currentHost?.remove();
    currentHost = undefined;
    if (originalScrollIntoView) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
    } else {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
    vi.unstubAllGlobals();
    vi.doUnmock('../content/content');
    history.replaceState(null, '', '/');
  }
});

describe('the lab adapter', () => {
  it('gives the page the 25 workshops: each of the 50 cores shows its context', async () => {
    const { open } = await loadAdapter();
    const cores = Object.entries(curriculumIds.workshops).flatMap(([workshop, contract]) =>
      (['rust', 'go'] as const).map((language) => ({
        workshop,
        language,
        core: contract.cores[language],
      })),
    );

    const withoutContext = cores.filter(({ workshop, language, core }) => {
      const context = open(`?sistema=${workshop}&ejercicio=${core}&paso=learn`, language);
      return !context?.textContent?.includes('Núcleo del taller');
    });

    expect(cores).toHaveLength(50);
    expect(withoutContext).toEqual([]);
    // Fifty mounts of the real page: seconds, more than the default timeout on a busy machine.
  }, 30_000);

  it('names the type of each campaign mission: repair, kata and final challenge', async () => {
    const { open } = await loadAdapter(BEFORE_THE_RUST_BOSS);
    const context = (id: string) => open(`?campana=rust-world-1&ejercicio=${id}&paso=learn`);

    expect(context('rust-101')).toHaveTextContent('XP · Reparación · lings');
    expect(context('rust-102')).toHaveTextContent('XP · Kata');
    expect(context('rust-103')).toHaveTextContent('0/30 XP · Desafío final');
  });

  it('shows a Go mission with the Go world', async () => {
    const { open } = await loadAdapter();

    const context = open('?campana=go-world-1&ejercicio=go-06&paso=learn', 'go');

    expect(context).toHaveTextContent('← La estación del rover');
  });

  it('reset clears the selection, so the next visit opens the map (FR-021)', async () => {
    const { api, host, open } = await loadAdapter();
    open('?ejercicio=rust-02&paso=code');

    act(() => void adapter()!.reset());

    expect(api.currentLabSession()).toMatchObject({ selectedId: null, mode: 'map' });

    act(() => adapter()!.unmount());
    open('');

    expect(within(host).getByRole('searchbox', { name: 'Buscar ejercicios' })).toBeInTheDocument();
  });

  it('the runner rejects a mission that the campaign keeps locked (FR-038)', async () => {
    const { api, toast, fetch, open } = await loadAdapter();
    open('?campana=rust-world-1&ejercicio=rust-103&paso=code');

    await act(() => api.labRunner.run(api.labCatalog.byId.get('rust-103')!));

    expect(toast).toHaveBeenCalledWith('Completá los requisitos de esta misión en tu campaña.');
    expect(fetch).not.toHaveBeenCalledWith('/api/runs', expect.anything());
    expect(adapter()!.exportState().records['rust-103']).toBeUndefined();
  });

  it('asks the server for the template of the programs when it mounts (A4 FR-029)', async () => {
    const { fetch, open } = await loadAdapter();

    open('?ejercicio=rust-02&paso=code');

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/harness', expect.anything()));
  });
});
