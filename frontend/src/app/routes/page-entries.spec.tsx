import { act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../build/curriculum.json';
import curriculumIds from '../../../../qa/fixtures/curriculum-ids.json';
import masterStorage from '../../../../qa/fixtures/progress-master-2a278ad-storage.json';
import type { CampaignConfig } from '../../entities/campaign';
import type { Exercise } from '../../entities/exercise';
import type { GuideLanguage } from '../../entities/guide';
import type { View } from '../../shared/config/url-grammar';
import type { Content } from '../content/content';

const LAB_KEY = 'taller-laboratorio-v1';
const MASTER_LAB = masterStorage['taller-laboratorio-v1'];
const CONTENT = curriculum as unknown as Content;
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
let currentPage: { root: Root; host: HTMLElement; leave: () => void } | undefined;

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

function labWith(solvedIds: readonly string[]): string {
  return JSON.stringify({ version: 1, records: passedRecords(solvedIds), selected: {} });
}

interface PagesOptions {
  url?: string;
  storedLab?: string;
  // The campaign engine starts without the lab evidence, so only the entry can bring it.
  campaignWithoutEvidence?: boolean;
}

async function loadPages(options: PagesOptions = {}) {
  vi.resetModules();
  Element.prototype.scrollIntoView = vi.fn();
  history.replaceState(null, '', options.url ?? '/');
  const writes: string[] = [];
  const items = new Map<string, string>();
  if (options.storedLab) items.set(LAB_KEY, options.storedLab);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem(key: string, value: string) {
      writes.push(key);
      items.set(key, value);
    },
    removeItem(key: string) {
      writes.push(key);
      items.delete(key);
    },
  });
  const fetch = vi.fn(() => Promise.reject(new TypeError('offline')));
  vi.stubGlobal('fetch', fetch);
  const stop = vi.fn();
  vi.doMock('../../shared/lib/celebration', () => ({ celebrate: vi.fn(), stop }));
  vi.doMock('../content/content', () => ({ getContent: () => CONTENT }));
  const api = await import('../lab/lab-api');
  api.labApi.init();
  const engines = await import('./page-engines');
  if (options.campaignWithoutEvidence) {
    const { campaignEngine } = await import('../../entities/campaign');
    campaignEngine.init(
      { exercises: EXERCISES, worlds: CONTENT.campaign } as unknown as CampaignConfig,
      null,
    );
  } else {
    engines.initCampaign(CONTENT);
  }
  engines.initSystems(CONTENT);
  const pages = await import('./page-entries');

  const host = document.createElement('div');
  host.id = 'main';
  document.body.append(host);
  const root = createRoot(host);
  currentPage = { root, host, leave: pages.leavePages };
  const notify = vi.fn<(message: string) => void>();
  const context = (language: GuideLanguage) => ({
    language,
    notify,
    redraw: vi.fn(),
    closeAdministration: vi.fn(),
  });
  // The order of the navigator: take the page away, leave the pages and enter the next one.
  const draw = (view: View, language: GuideLanguage = 'rust') => {
    act(() => root.render(null));
    pages.leavePages();
    act(() => root.render(pages.enterPage(view, context(language))));
  };
  const openLab = (query: string, language: GuideLanguage = 'rust') => {
    history.replaceState(null, '', `/${query}#laboratorio`);
    draw('laboratorio', language);
    return host.querySelector('.quest-lab-context');
  };
  return { api, pages, context, host, root, notify, fetch, stop, writes, draw, openLab };
}

afterEach(() => {
  try {
    act(() => currentPage?.root.unmount());
    currentPage?.leave();
  } finally {
    currentPage?.host.remove();
    currentPage = undefined;
    if (originalScrollIntoView) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
    } else {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.doUnmock('../../shared/lib/celebration');
    vi.doUnmock('../content/content');
    history.replaceState(null, '', '/');
  }
});

const MASTER = { url: '/#campana', storedLab: MASTER_LAB };

describe('the laboratory entry', () => {
  it('gives the page the 25 workshops: each of the 50 cores shows its context', async () => {
    const { openLab } = await loadPages();
    const cores = Object.entries(curriculumIds.workshops).flatMap(([workshop, contract]) =>
      (['rust', 'go'] as const).map((language) => ({
        workshop,
        language,
        core: contract.cores[language],
      })),
    );

    const withoutContext = cores.filter(({ workshop, language, core }) => {
      const context = openLab(`?sistema=${workshop}&ejercicio=${core}&paso=learn`, language);
      return !context?.textContent?.includes('Núcleo del taller');
    });

    expect(cores).toHaveLength(50);
    expect(withoutContext).toEqual([]);
    // Fifty draws of the real page: seconds, more than the default timeout on a busy machine.
  }, 30_000);

  it('names the type of each campaign mission: repair, kata and final challenge', async () => {
    const { openLab } = await loadPages({ storedLab: labWith(BEFORE_THE_RUST_BOSS) });
    const context = (id: string) => openLab(`?campana=rust-world-1&ejercicio=${id}&paso=learn`);

    expect(context('rust-101')).toHaveTextContent('XP · Reparación · lings');
    expect(context('rust-102')).toHaveTextContent('XP · Kata');
    expect(context('rust-103')).toHaveTextContent('0/30 XP · Desafío final');
  });

  it('shows a Go mission with the Go world', async () => {
    const { openLab } = await loadPages();

    const context = openLab('?campana=go-world-1&ejercicio=go-06&paso=learn', 'go');

    expect(context).toHaveTextContent('← La estación del rover');
  });

  it('reset clears the selection, so the next visit opens the map (FR-021)', async () => {
    const { api, host, openLab } = await loadPages();
    openLab('?ejercicio=rust-02&paso=code');

    act(() => void api.labApi.reset());

    expect(api.currentLabSession()).toMatchObject({ selectedId: null, mode: 'map' });

    openLab('');

    expect(within(host).getByRole('searchbox', { name: 'Buscar ejercicios' })).toBeInTheDocument();
  });

  it('the runner rejects a mission that the campaign keeps locked (FR-038)', async () => {
    const { api, notify, fetch, openLab } = await loadPages();
    openLab('?campana=rust-world-1&ejercicio=rust-103&paso=code');

    await act(() => api.labRunner.run(api.labCatalog.byId.get('rust-103')!));

    expect(notify).toHaveBeenCalledWith('Completá los requisitos de esta misión en tu campaña.');
    expect(fetch).not.toHaveBeenCalledWith('/api/runs', expect.anything());
    expect(api.labApi.exportState().records['rust-103']).toBeUndefined();
  });

  it('asks the server for the template of the programs when it is entered (A4 FR-029)', async () => {
    const { fetch, openLab } = await loadPages();

    openLab('?ejercicio=rust-02&paso=code');

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/harness', expect.anything()));
  });
});

describe('the campaign entry', () => {
  it('leaving the pages stops the celebration even when nothing is drawn', async () => {
    const { pages, stop } = await loadPages(MASTER);

    pages.leavePages();

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('entering draws the campaign and writes nothing', async () => {
    const { host, writes, draw } = await loadPages(MASTER);

    draw('campana');

    expect(within(host).getByRole('region', { name: 'Estación del robot' })).toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it('entering absorbs the lab evidence before the first draw', async () => {
    const { host, draw } = await loadPages({ ...MASTER, campaignWithoutEvidence: true });

    draw('campana');

    expect(within(host).getByText('180 / 720 XP de campaña')).toBeInTheDocument();
  });

  it('two entries in a row leave nothing of the first page', async () => {
    const { draw } = await loadPages(MASTER);
    const errors = vi.spyOn(console, 'error');

    draw('campana');
    draw('campana');

    expect(errors).not.toHaveBeenCalled();
  });

  it('a page that cannot be drawn is reported in Spanish', async () => {
    const { pages, context } = await loadPages(MASTER);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { campaignEngine } = await import('../../entities/campaign');
    vi.spyOn(campaignEngine, 'getSummary').mockImplementation(() => {
      throw new Error('broken summary');
    });
    const broken = createRoot(document.createElement('div'), {
      onUncaughtError: (error) => console.error(pages.pageFailureMessage('campana'), error),
    });

    // Outside act: inside it React rethrows the error instead of calling onUncaughtError.
    broken.render(pages.enterPage('campana', context('rust')));

    await vi.waitFor(() =>
      expect(errors).toHaveBeenCalledWith(
        'No se pudo mostrar la campaña.',
        expect.objectContaining({ message: 'broken summary' }),
      ),
    );
    broken.unmount();
  });

  it('entering reads ?mundo= once and does not rewrite the URL', async () => {
    const { host, draw } = await loadPages({ ...MASTER, url: '/?mundo=rust-world-2#campana' });
    const replace = vi.spyOn(history, 'replaceState');

    draw('campana');

    expect(within(host).getByRole('region', { name: 'Puerto de señales' })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(location.search).toBe('?mundo=rust-world-2');
  });

  it('a second entry replaces the first page and keeps the chosen world', async () => {
    const { host, draw } = await loadPages(MASTER);
    const user = userEvent.setup();
    draw('campana');
    await user.click(within(host).getByRole('button', { name: /^Mundo 3: / }));
    history.replaceState(null, '', '/#campana');

    draw('campana');

    expect(host.querySelectorAll('.quest-hero')).toHaveLength(1);
    expect(within(host).getByRole('region', { name: 'Archivo de rutas' })).toBeInTheDocument();
  });

  it('a Go entry after a Rust choice falls back to the first open Go world', async () => {
    const { host, draw } = await loadPages(MASTER);
    const user = userEvent.setup();
    draw('campana');
    await user.click(within(host).getByRole('button', { name: /^Mundo 2: / }));
    history.replaceState(null, '', '/#campana');

    draw('campana', 'go');

    expect(within(host).getByRole('region', { name: 'La estación del rover' })).toBeInTheDocument();
  });

  it('a linked world stays remembered after its query is removed before a second entry', async () => {
    const { host, draw } = await loadPages({ ...MASTER, url: '/?mundo=rust-world-2#campana' });
    draw('campana');
    history.replaceState(null, '', '/#campana');

    draw('campana');

    expect(within(host).getByRole('region', { name: 'Puerto de señales' })).toBeInTheDocument();
  });
});

describe('the administration route', () => {
  const account = (role: 'admin' | 'student') => ({
    id: 1,
    name: 'Olga Ruiz',
    email: 'olga@x.com',
    role,
    privacyAccepted: true,
  });

  async function resolveFor(role: 'admin' | 'student') {
    const { pages } = await loadPages();
    // The session of the freshly loaded modules, the one the pages read.
    const { sessionStore } = await import('../../entities/session');
    sessionStore.setState({ status: 'signed-in', user: account(role) });
    return pages.resolveRoute;
  }

  it('is for an admin', async () => {
    const resolveRoute = await resolveFor('admin');

    expect(resolveRoute('administracion')).toBe('administracion');
  });

  it('shows the route to a student, and leaves the other views alone', async () => {
    const resolveRoute = await resolveFor('student');

    expect(resolveRoute('administracion')).toBe('recorrido');
    expect(resolveRoute('atlas')).toBe('atlas');
  });

  it('is named in Spanish when its page cannot be drawn', async () => {
    const { pages } = await loadPages();

    expect(pages.pageFailureMessage('administracion')).toBe(
      'No se pudo mostrar la administración.',
    );
  });
});
