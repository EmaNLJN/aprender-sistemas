/* Arranque real de la aplicación: empaqueta frontend/src/app/main.tsx con esbuild (CSS ignorado,
 * JSX automático, plataforma browser) y lo ejecuta en un contexto vm con el DOM falso
 * de qa/lib/fake-dom.ts. node qa/boot-check.ts
 *
 * Cubre lo que los checks por módulo no ven: que cada adaptador real publique los
 * métodos que app.js consume (qa/lib/app-adapters.ts), que la app arranque, que cada
 * vista se pueda navegar por hash y que «Borrar todo» termine. Un adaptador al que le
 * falta un método rompe el arranque, y ningún check con adaptadores falsos lo detecta.
 *
 * Límite: el DOM falso no parsea HTML ni calcula layout; sólo se verifica que renderizar
 * no lance y que las vistas dejen contenido, no su aspecto.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { missingAdapterMethods } from './lib/app-adapters.ts';
import {
  createBootHarness,
  describeError,
  publishedGlobals,
  VIEWS,
  type BootHarness,
  type HarnessOptions,
} from './lib/boot-harness.ts';
import {
  createContentServer,
  PORTION_URLS,
  type ContentBehavior,
  type ContentServer,
  type ContentServerOptions,
} from './lib/content-server.ts';
import { curriculumDocument } from './lib/content-document.ts';
import { FakeText, type FakeElement, type FakeNode } from './lib/fake-dom.ts';
import { CAMPAIGN_ADAPTER_SOURCE } from './lib/legacy-sources.ts';
import { bundleApp, runSource } from './lib/sources.ts';

const ENTRY = 'frontend/src/app/main.tsx';

async function boot(
  initialStorage: Record<string, string> = {},
  server: ContentServer = createContentServer(),
): Promise<BootHarness> {
  const harness = createBootHarness({ fetch: server.fetch });
  for (const [key, text] of Object.entries(initialStorage)) harness.storage.set(key, text);
  try {
    vm.runInContext(await bundleApp(ENTRY), harness.context, { filename: ENTRY });
  } catch (error) {
    harness.bootError = describeError(error);
    return harness;
  }
  await harness.flush();
  return harness;
}

// Since D1c the stores live in the space of the account; the scenarios name their keys as in v1.
const ACCOUNT_SPACE = 'taller-v2:41:';

function spaceKey(key: string): string {
  return ACCOUNT_SPACE + key;
}

// Whose space the browser holds: a number that the boot saves, not progress.
const REMEMBERED_ACCOUNT = 'taller-v2-cuenta';

function progressKeysOf(harness: BootHarness): Record<string, string> {
  const { [REMEMBERED_ACCOUNT]: account, ...progress } = Object.fromEntries(harness.storage);
  assert.equal(account, '41');
  return progress;
}

function inAccountSpace(progress: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(progress).map(([key, text]) => [spaceKey(key), text]));
}

// Arranca con ese progreso en el espacio de la cuenta y exige que la evaluación de main.tsx no
// haya lanzado.
async function bootApp(progress: Record<string, string> = {}): Promise<BootHarness> {
  const harness = await boot(inAccountSpace(progress));
  assert.equal(harness.bootError, undefined, 'main.tsx lanzó al evaluarse');
  return harness;
}

const APP_SHELL = 'frontend/app.js';
const PROGRESS_BACKUP = 'frontend/src/app/progress-backup/app-progress-backup.ts';
const LAB_API = 'frontend/src/app/legacy/lab-api.ts';

interface ExposedProgressBackup {
  resetAll(confirmation: { password: string }): Promise<{ notice?: string }>;
  exportProgress(): { text: string };
  planImport(text: string): unknown;
  applyImport(plan: unknown): Promise<{ notice: string }>;
}

interface ExposedApp {
  startApp(progressBackup: ExposedProgressBackup): void;
  appProgressBackup(): ExposedProgressBackup;
  labApi: Record<string, unknown>;
}

function exposed<T>(harness: BootHarness): T {
  return harness.context['__QA_EXPOSED__'] as T;
}

async function bootExposingBackup(): Promise<{
  harness: BootHarness;
  server: ContentServer;
  backup: ExposedProgressBackup;
  stores: Record<string, unknown>;
}> {
  const server = createContentServer();
  const harness = createBootHarness({ fetch: server.fetch });
  const bundle = await bundleApp(ENTRY, { expose: [PROGRESS_BACKUP, LAB_API] });
  vm.runInContext(bundle, harness.context, { filename: ENTRY });
  await harness.flush();
  const { appProgressBackup, labApi } = exposed<ExposedApp>(harness);
  const stores = {
    labApi,
    TallerCampaignEngine: harness.context['TallerCampaignEngine'],
    TallerSystemsEngine: harness.context['TallerSystemsEngine'],
  };
  return { harness, server, backup: appProgressBackup(), stores };
}

let passed = 0;
let failed = 0;
async function test(name: string, run: () => Promise<void> | void): Promise<void> {
  try {
    await run();
    passed++;
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    failed++;
    process.stderr.write(`FAIL ${name}\n${describeError(error)}\n`);
  }
}

await test('arranque: main.tsx se evalúa sin excepciones y #main queda con contenido', async () => {
  const { elements, errors } = await bootApp();
  assert.deepEqual(errors, []);
  const main = elements['main'];
  assert.notEqual(main ? main.innerHTML + mountedText(main) : '', '');
});

await test('adaptadores: cada window.Taller* real publica los métodos que consume app.js', async () => {
  const { context } = await boot();
  assert.deepEqual(missingAdapterMethods(context), []);
});

await test('TallerCampaign publishes exactly the three methods that app.js uses', async () => {
  const { context } = await boot();
  assert.deepEqual(Object.keys(context.TallerCampaign as object).sort(), [
    'mount',
    'refresh',
    'unmount',
  ]);
});

const REACT_VIEWS: ReadonlySet<string> = new Set([
  'recorrido',
  'atlas',
  'proyecto',
  'sistemas',
  'campana',
  'biblioteca',
  'laboratorio',
  'metodo',
]);

function mountedText(node: FakeNode): string {
  if (node instanceof FakeText) return node.nodeValue;
  return node.textContent + node.childNodes.map(mountedText).join('');
}

// Texto del encabezado que cada vista escribe en #main; es la señal de que renderizó.
const VIEW_HEADINGS: Record<(typeof VIEWS)[number], string> = {
  recorrido: 'TU TALLER DE RUST',
  campana: 'CAMPAÑA · RUST',
  sistemas: 'SISTEMAS · APRENDER DESARMANDO',
  atlas: '',
  laboratorio: 'LABORATORIO · RUST',
  biblioteca: 'RECURSOS CON INTENCIÓN',
  proyecto: 'UNA IDEA QUE CRECE CON VOS',
  metodo: 'HACER ESPACIO PARA APRENDER',
};

await test('navegación: cada vista se renderiza por hash sin lanzar', async () => {
  // Un único recorrido en la misma sesión: cada vista desmonta a la anterior.
  const harness = await bootApp();
  const main = harness.elements['main'];
  assert.ok(main);
  for (const view of VIEWS) {
    harness.navigate(view);
    await harness.flush();
    assert.deepEqual(harness.errors, [], `errores al navegar a #${view}`);
    if (REACT_VIEWS.has(view)) {
      assert.ok(main.childNodes.length > 0, `#${view} no montó nodos en #main`);
      assert.ok(
        mountedText(main).includes(VIEW_HEADINGS[view]),
        `#${view} no mostró su encabezado`,
      );
    } else {
      assert.ok(main.innerHTML.includes(VIEW_HEADINGS[view]), `#${view} no mostró su encabezado`);
    }
  }
});

const STORAGE_KEY = 'taller-learning-v1';
const BACKUP_KEY = 'taller-learning-v1:respaldo';
const STORE_RESET_METHODS = [
  ['labApi', 'reset'],
  ['TallerCampaignEngine', 'reset'],
  ['TallerSystemsEngine', 'reset'],
] as const;

await test('resetting everything resets each store, leaves a blank route and keeps the v1 keys', async () => {
  const { harness, backup, stores } = await bootExposingBackup();
  const progress = { version: 1, completed: ['rust-ownership'], favorites: ['rustlings'] };
  for (const key of [STORAGE_KEY, spaceKey(STORAGE_KEY)])
    harness.storage.set(key, JSON.stringify(progress));
  for (const key of [BACKUP_KEY, spaceKey(BACKUP_KEY)]) harness.storage.set(key, 'copia anterior');
  const reset: string[] = [];
  for (const [adapter, method] of STORE_RESET_METHODS) {
    const target = stores[adapter] as Record<string, (...args: unknown[]) => unknown>;
    const original = target[method];
    if (!original) continue;
    target[method] = (...args) => (reset.push(`${adapter}.${method}`), original(...args));
  }
  const { notice } = await backup.resetAll({ password: 'contraseña de prueba' });
  await harness.flush();
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(
    reset,
    STORE_RESET_METHODS.map(([adapter, method]) => `${adapter}.${method}`),
  );
  // In the space, only the copy of the new epoch.
  assert.deepEqual(Object.keys(progressKeysOf(harness)), [
    STORAGE_KEY,
    BACKUP_KEY,
    spaceKey('copia'),
  ]);
  assert.equal(harness.storage.get(STORAGE_KEY), JSON.stringify(progress));
  assert.equal(harness.storage.get(BACKUP_KEY), 'copia anterior');
  const exported = JSON.parse(backup.exportProgress().text) as { completed: string[] };
  assert.deepEqual(exported.completed, []);
  assert.equal(notice, 'Progreso reiniciado. Un nuevo comienzo.');
});

await test('resetting everything makes the three requests before the first local reset', async () => {
  const { harness, backup, stores } = await bootExposingBackup();
  const events: string[] = [];
  const realFetch = harness.context['fetch'] as (
    url: string,
    init?: { method?: string },
  ) => Promise<unknown>;
  harness.context['fetch'] = (url: string, init?: { method?: string }) => {
    if (url.startsWith('/api/progress') || url === '/api/auth/confirm-password') {
      events.push(`${init?.method ?? 'GET'} ${url}`);
    }
    return realFetch(url, init);
  };
  for (const [adapter, method] of STORE_RESET_METHODS) {
    const target = stores[adapter] as Record<string, (...args: unknown[]) => unknown>;
    const original = target[method];
    if (!original) continue;
    target[method] = (...args) => (events.push(`${adapter}.${method}`), original(...args));
  }
  await backup.resetAll({ password: 'contraseña de prueba' });
  assert.deepEqual(events, [
    'POST /api/auth/confirm-password',
    'GET /api/progress',
    'POST /api/progress/reset',
    ...STORE_RESET_METHODS.map(([adapter, method]) => `${adapter}.${method}`),
    // The photo of the new epoch.
    'GET /api/progress',
  ]);
});

// Las cuatro claves que escribió master 2a278ad: contrato congelado de compatibilidad.
const MASTER_STORAGE = JSON.parse(
  readFileSync('qa/fixtures/progress-master-2a278ad-storage.json', 'utf8'),
) as Record<string, string>;

// Un arranque sano no debe escribir, respaldar ni avisar.
function assertQuietBoot(harness: BootHarness, expected: Record<string, string>): void {
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(progressKeysOf(harness), expected);
  assert.deepEqual(
    [...harness.storage.keys()].filter((key) => key.includes(':respaldo')),
    [],
  );
  assert.equal(harness.elements['toast']?.textContent, '', 'la carga mostró un aviso');
}

await test('compatibilidad: arrancar con el progreso de master no escribe, no respalda ni avisa', async () => {
  const harness = await bootApp(MASTER_STORAGE);
  assertQuietBoot(harness, inAccountSpace(MASTER_STORAGE));
});

await test('D1c: con el progreso de master en las claves v1, arrancar no las toca ni escribe el espacio de la cuenta', async () => {
  const server = createContentServer();
  const harness = await boot(MASTER_STORAGE, server);
  assert.equal(harness.bootError, undefined);
  assertQuietBoot(harness, MASTER_STORAGE);
  assert.deepEqual(
    server.progressRequests.map(({ route }) => route),
    ['GET /api/progress'],
  );
});

await test('compatibilidad: lo que escribe esta versión se relee sin respaldos ni avisos', async () => {
  const first = await bootApp(MASTER_STORAGE);
  // El recorrido sólo guarda ante una acción del alumno: cambiar de idioma y volver al
  // original provoca la escritura real del mismo estado, normalizado por app.js.
  const buttons = (
    first.context.document as { querySelectorAll(s: string): FakeElement[] }
  ).querySelectorAll('[data-language]');
  const original = JSON.parse(MASTER_STORAGE['taller-learning-v1'] ?? '{}').language as string;
  for (const language of [original === 'go' ? 'rust' : 'go', original]) {
    await buttons.find((button) => button.dataset.language === language)?.dispatch('click');
    await first.flush();
  }
  const exported = (adapter: string): string =>
    JSON.stringify((first.context[adapter] as { exportState(): unknown }).exportState());
  const written: Record<string, string> = {
    'taller-learning-v1': first.storage.get(spaceKey('taller-learning-v1')) ?? '',
    'taller-laboratorio-v1': exported('TallerLab'),
    'taller-campaign-v1': exported('TallerCampaignEngine'),
    'taller-systems-v1': exported('TallerSystemsEngine'),
  };
  const second = await bootApp(written);
  assertQuietBoot(second, inAccountSpace(written));
});

const CAMPAIGN_KEY = 'taller-campaign-v1';
const SYSTEMS_KEY = 'taller-systems-v1';
const LAB_KEY = 'taller-laboratorio-v1';
// Evidencia aprobada de rust-02 (misión del mundo 1 de Rust) tomada del laboratorio de master.
const LAB_WITH_PASSED_RUST_MISSION = MASTER_STORAGE[LAB_KEY] ?? '';

// Recorre las vistas que montan campaña, Sistemas y laboratorio: cada una sincroniza al renderizar.
async function visitProgressViews(harness: BootHarness): Promise<void> {
  for (const view of ['campana', 'sistemas', 'laboratorio']) {
    harness.navigate(view);
    await harness.flush();
  }
}

await test('integridad: una copia de campaña ilegible sobrevive al arranque y a la navegación', async () => {
  // Copia `version: 2` con un checkpoint: esta versión no la entiende y no puede fusionarla.
  const unreadable = JSON.stringify({
    version: 2,
    seals: {},
    checkpoints: { 'rust-world-1': { passed: true, lastAnswer: 0 } },
  });
  const harness = await bootApp({
    [CAMPAIGN_KEY]: unreadable,
    [LAB_KEY]: LAB_WITH_PASSED_RUST_MISSION,
  });
  assert.equal(harness.storage.get(spaceKey(CAMPAIGN_KEY)), unreadable);
  assert.equal(harness.storage.get(spaceKey(`${CAMPAIGN_KEY}:respaldo`)), unreadable);
  await visitProgressViews(harness);
  assert.deepEqual(harness.errors, []);
  assert.equal(
    harness.storage.get(spaceKey(CAMPAIGN_KEY)),
    unreadable,
    'la navegación pisó la copia ilegible',
  );
  assert.equal(harness.storage.get(spaceKey(`${CAMPAIGN_KEY}:respaldo`)), unreadable);
  assert.equal(
    harness.storage.has(spaceKey(SYSTEMS_KEY)),
    false,
    'la navegación creó la clave de Sistemas',
  );
});

await test('integridad: con la clave de campaña ausente, arrancar y navegar no la crean', async () => {
  const harness = await bootApp({ [LAB_KEY]: LAB_WITH_PASSED_RUST_MISSION });
  await visitProgressViews(harness);
  assert.deepEqual(harness.errors, []);
  assert.equal(harness.storage.has(spaceKey(CAMPAIGN_KEY)), false, 'se creó la clave de campaña');
  assert.equal(harness.storage.has(spaceKey(SYSTEMS_KEY)), false, 'se creó la clave de Sistemas');
});

// Exportaciones reales de master 2a278ad y d0e1b49: contrato congelado de compatibilidad.
const FROZEN_EXPORTS = [
  'qa/fixtures/progress-master-2a278ad-export.json',
  'qa/fixtures/progress-d0e1b49-export.json',
];

interface ExportedProgress {
  completed: string[];
  lab: { records: object };
  campaign: { seals: object; checkpoints: object };
  systems: { records: object };
}

interface ImportEnvelope {
  source: string;
  raw: string;
  normalized: Omit<ExportedProgress, 'completed'> & { route: { completed: string[] } };
}

function importedIds(progress: Omit<ExportedProgress, 'completed'>): string[][] {
  const { lab, campaign, systems } = progress;
  return [lab.records, campaign.seals, campaign.checkpoints, systems.records].map((records) =>
    Object.keys(records).sort(),
  );
}

for (const file of FROZEN_EXPORTS) {
  await test(`importación: ${file} va entera a la cuenta, sin omisiones de los adaptadores reales`, async () => {
    const { harness, server, backup } = await bootExposingBackup();
    const text = readFileSync(file, 'utf8');
    const { notice } = await backup.applyImport(backup.planImport(text));
    await harness.flush();
    assert.deepEqual(harness.errors, []);
    assert.equal(notice, 'Copia importada y combinada con el progreso de tu cuenta.');
    const [sent] = server.progressRequests.filter(
      ({ route }) => route === 'POST /api/progress/import',
    );
    const { source, raw, normalized } = sent?.body as ImportEnvelope;
    const exported = JSON.parse(text) as ExportedProgress;
    assert.equal(source, 'export');
    assert.equal(raw, text);
    assert.deepEqual(normalized.route.completed, exported.completed);
    assert.deepEqual(importedIds(normalized), importedIds(exported));
  });
}

const LEGACY_SOURCES = ['frontend/app.js', LAB_API];
const REACT_ADAPTERS = [CAMPAIGN_ADAPTER_SOURCE, 'frontend/src/app/legacy/register-lab.tsx'];

await test('each legacy source evaluated alone neither throws nor touches the storage', async () => {
  const problems: string[] = [];
  for (const source of [...LEGACY_SOURCES, ...REACT_ADAPTERS]) {
    const harness = createBootHarness({ blockStorage: true });
    try {
      if (REACT_ADAPTERS.includes(source)) {
        vm.runInContext(await bundleApp(source), harness.context, { filename: source });
      } else {
        runSource(harness.context, source);
      }
    } catch (error) {
      problems.push(`${source} threw: ${(error as Error).message}`);
      continue;
    }
    if (harness.storageAccesses !== 0) {
      problems.push(`${source} read the storage ${harness.storageAccesses} time(s)`);
    }
  }
  assert.deepEqual(problems, []);
});

interface GuideWithBrokenTitle {
  tracks: { rust: { modules: [{ title: unknown }] } };
}

interface UnstartedApp {
  harness: BootHarness;
  startApp(): void;
}

async function evaluateWithoutStartCall(options: HarnessOptions = {}): Promise<UnstartedApp> {
  const harness = createBootHarness({ fetch: createContentServer().fetch, ...options });
  const bundle = await bundleApp(ENTRY, {
    withoutStartCall: true,
    expose: [APP_SHELL, PROGRESS_BACKUP],
  });
  vm.runInContext(bundle, harness.context, { filename: ENTRY });
  await harness.flush();
  const app = exposed<ExposedApp>(harness);
  return { harness, startApp: () => app.startApp(app.appProgressBackup()) };
}

await test('main.tsx without its call evaluates quietly and leaves #main empty', async () => {
  const { harness } = await evaluateWithoutStartCall({ blockStorage: true });
  // The content copy and the progress stage ask once each whether the browser lets them save.
  assert.equal(harness.storageAccesses, 2);
  // The other tabs, the window and the page that come back, the connection and the page that
  // closes (D1c).
  assert.equal(harness.listenerCount(), 5);
  assert.equal(harness.intervals, 0);
  assert.equal(harness.elements['main']?.innerHTML, '');
});

const STORAGE_KEYS_IN_ORDER = [
  'taller-laboratorio-v1',
  'taller-learning-v1',
  'taller-campaign-v1',
  'taller-systems-v1',
].map(spaceKey);
const INITIALIZERS = [
  ['TallerLab', 'init'],
  ['TallerCampaignEngine', 'init'],
  ['TallerSystems', 'init'],
] as const;

function recordInitializations(harness: BootHarness): string[] {
  const initializations: string[] = [];
  for (const [adapter, method] of INITIALIZERS) {
    const target = harness.context[adapter] as Record<string, (...args: unknown[]) => unknown>;
    const original = target[method];
    if (!original) continue;
    target[method] = (...args) => {
      const main = harness.elements['main'];
      const mainWasEmpty = main !== undefined && main.innerHTML + mountedText(main) === '';
      initializations.push(`${adapter}.${method}${mainWasEmpty ? '' : ' after drawing'}`);
      return original(...args);
    };
  }
  return initializations;
}

await test('startApp initializes in order and draws the first view', async () => {
  const { harness, startApp } = await evaluateWithoutStartCall();
  const initializations = recordInitializations(harness);
  const callsBefore = harness.storageCalls.length;
  startApp();
  assert.deepEqual(initializations, [
    'TallerLab.init',
    'TallerCampaignEngine.init',
    'TallerSystems.init',
  ]);
  const firstReads = [
    ...new Set(
      harness.storageCalls
        .slice(callsBefore)
        .filter((call) => call.startsWith('getItem '))
        .map((call) => call.slice('getItem '.length))
        .filter((key) => STORAGE_KEYS_IN_ORDER.includes(key)),
    ),
  ];
  assert.deepEqual(firstReads, STORAGE_KEYS_IN_ORDER);
  const main = harness.elements['main'];
  assert.notEqual(main ? main.innerHTML + mountedText(main) : '', '');
});

await test('startApp hands the campaign engine both catalogs and the lab evidence', async () => {
  const labKey = 'taller-laboratorio-v1';
  const { context } = await bootApp({ [labKey]: MASTER_STORAGE[labKey] ?? '' });
  const engine = context.TallerCampaignEngine as {
    getWorlds(language: string): unknown[];
    syncLab(labState: unknown): { xpGained: number };
  };
  const lab = context.TallerLab as { exportState(): unknown };
  assert.equal(engine.getWorlds('rust').length, 4);
  assert.equal(engine.getWorlds('go').length, 4);
  assert.equal(engine.syncLab(lab.exportState()).xpGained, 0, 'old evidence announced as new XP');
});

await test('a second startApp call fails', async () => {
  const { harness, startApp } = await evaluateWithoutStartCall();
  startApp();
  const listenersBefore = harness.listenerCount();
  const intervalsBefore = harness.intervals;
  assert.throws(
    () => startApp(),
    (error: unknown) =>
      (error as Error).message === 'startApp ya se llamó: el arranque corre una sola vez.',
  );
  assert.equal(harness.listenerCount(), listenersBefore);
  assert.equal(harness.intervals, intervalsBefore);
});

await test('startApp registers no interval', async () => {
  const { harness, startApp } = await evaluateWithoutStartCall();
  startApp();
  assert.equal(harness.intervals, 0);
});

await test('a route that throws while drawing is reported in Spanish and the shell keeps navigating', async () => {
  const document = structuredClone(curriculumDocument<{ guide: GuideWithBrokenTitle }>());
  document.guide.tracks.rust.modules[0].title = { broken: true };
  const harness = await boot({}, createContentServer([{ kind: 'document', document }]));
  assert.equal(harness.errors.length, 1);
  assert.ok(harness.errors[0]?.startsWith('No se pudo mostrar el recorrido.'), harness.errors[0]);
  harness.navigate('biblioteca');
  await harness.flush();
  const main = harness.elements['main'];
  assert.ok(main && mountedText(main).includes(VIEW_HEADINGS['biblioteca']));
});

function withUnreadableCampaign(): unknown {
  const document = curriculumDocument<{ campaign: { rust: { id: string }[] } }>();
  const rust = document.campaign.rust.map(({ id }) => ({ id }));
  return { ...document, campaign: { ...document.campaign, rust } };
}

await test('content that no view can read leaves an error in #main that offers to reload', async () => {
  const unreadable = { kind: 'document' as const, document: withUnreadableCampaign() };
  const harness = await boot({}, createContentServer([unreadable]));
  assert.deepEqual(
    harness.errors.map((error) => error.split('.')[0]),
    ['No se pudo preparar la sincronización del progreso', 'No se pudo iniciar el taller'],
  );
  const markup = harness.elements['main']?.innerHTML ?? '';
  assert.ok(markup.includes('No se pudo abrir el taller'), 'the error is not in #main');
  assert.ok(markup.includes('role="alert"'));
  const button = harness.elements['boot-reload'];
  assert.ok(button, 'there is no «Recargar» button');
  assert.equal(button.focused, 1);
});

const SESSION_URL = '/api/session';
const LOADING_MESSAGE = 'Cargando el contenido del taller';

await test('the gate publishes before any view or catalog exists', async () => {
  const { published } = await boot();
  assert.equal(published.length, 1, 'the gate did not publish the content once');
  assert.deepEqual(published[0]?.globals, []);
});

await test('the happy path never shows the loading state and asks for the content once', async () => {
  const server = createContentServer();
  const harness = await boot({}, server);
  assert.deepEqual(server.sessionRequests, [SESSION_URL]);
  assert.deepEqual(server.requests, PORTION_URLS);
  assert.equal(harness.published.length, 1, 'the gate did not publish the content');
  assert.deepEqual(
    harness.mainWrites.filter((markup) => markup.includes(LOADING_MESSAGE)),
    [],
  );
  assert.deepEqual(harness.errors, []);
});

await test('the session is asked once, before the content', async () => {
  const server = createContentServer();
  const harness = await boot({}, server);
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(server.order, [SESSION_URL, ...PORTION_URLS]);
});

function withoutPortion(): unknown {
  const document = curriculumDocument<{ lab: Record<string, unknown> }>();
  return { ...document, lab: { rust: document.lab['rust'] } };
}

function withMalformedPortion(): unknown {
  const document = curriculumDocument<{ quests: Record<string, unknown> }>();
  return { ...document, quests: { ...document.quests, rust: {} } };
}

interface FailureCase {
  mode: string;
  behavior: ContentBehavior;
  failure: string;
  extraText?: string;
}

const FAILURE_CASES: FailureCase[] = [
  { mode: 'network', behavior: { kind: 'reject' }, failure: 'network' },
  { mode: '404', behavior: { kind: 'status', status: 404 }, failure: 'status' },
  { mode: '500', behavior: { kind: 'status', status: 500 }, failure: 'status' },
  { mode: 'timeout', behavior: { kind: 'hang' }, failure: 'timeout' },
  { mode: 'body', behavior: { kind: 'text', body: '<html>' }, failure: 'body' },
  {
    mode: 'missing portion',
    behavior: { kind: 'document', document: withoutPortion() },
    failure: 'status',
  },
  {
    mode: 'malformed portion',
    behavior: { kind: 'document', document: withMalformedPortion() },
    failure: 'shape',
  },
];

function retryButton(harness: BootHarness): FakeElement {
  const button = harness.elements['content-retry'];
  assert.ok(button, 'there is no «Reintentar» button');
  return button;
}

async function expectFailureShown(
  server: ContentServer,
  failure: string,
  extraText?: string,
): Promise<void> {
  const harness = await boot(MASTER_STORAGE, server);
  assert.equal(harness.bootError, undefined);
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(publishedGlobals(harness.context), []);
  assert.deepEqual(harness.storageCalls, []);
  assert.deepEqual(Object.fromEntries(harness.storage), MASTER_STORAGE);
  assert.equal(harness.elements['toast']?.textContent, '');
  const markup = harness.elements['main']?.innerHTML ?? '';
  assert.ok(markup.includes('No se pudo cargar el contenido'), 'the error is not in #main');
  assert.ok(markup.includes('Reintentar'));
  assert.ok(markup.includes(`data-failure="${failure}"`), `the failure is not ${failure}`);
  if (extraText) assert.ok(markup.includes(extraText));
  assert.equal(retryButton(harness).focused, 1);
}

for (const { mode, behavior, failure, extraText } of FAILURE_CASES) {
  await test(`a failed content request (${mode}) leaves the views unevaluated and offers a retry`, () =>
    expectFailureShown(createContentServer([behavior]), failure, extraText));
}

await test('only the resource that is not there fails when one portion is missing', async () => {
  const server = createContentServer([{ kind: 'document', document: withoutPortion() }]);
  const answers = await Promise.all(PORTION_URLS.map((url) => server.fetch(url)));
  assert.deepEqual(
    PORTION_URLS.filter((_url, index) => answers[index]?.status !== 200),
    ['/api/exercises?catalog=lab&language=go'],
  );
});

await test('a retry that succeeds starts the views without a second boot', async () => {
  const server = createContentServer([{ kind: 'reject' }, { kind: 'serve' }]);
  const harness = await boot({}, server);
  await retryButton(harness).dispatch('click');
  await harness.flush();
  assert.deepEqual(harness.errors, []);
  assert.ok(publishedGlobals(harness.context).includes('TallerLab'), 'the views did not start');
  const main = harness.elements['main'];
  const markup = main ? main.innerHTML + mountedText(main) : '';
  assert.notEqual(markup, '');
  assert.equal(markup.includes('No se pudo cargar el contenido'), false);
  assert.equal(server.sessionRequests.length, 2);
});

await test('two consecutive clicks on retry make a single request', async () => {
  const server = createContentServer([{ kind: 'reject' }, { kind: 'serve' }]);
  const harness = await boot({}, server);
  const button = retryButton(harness);
  await Promise.all([button.dispatch('click'), button.dispatch('click')]);
  await harness.flush();
  assert.equal(server.sessionRequests.length, 2);
});

const MOVED_VERSION = 'f'.repeat(32);

const API_FAILURE_CASES: { mode: string; options: ContentServerOptions; failure: string }[] = [
  {
    mode: 'the session does not answer',
    options: { session: [{ kind: 'reject' }] },
    failure: 'network',
  },
  {
    mode: 'the session outlasts the budget',
    options: { session: [{ kind: 'hang' }] },
    failure: 'timeout',
  },
  {
    mode: 'nothing was imported',
    options: { session: [{ kind: 'no-content' }] },
    failure: 'status',
  },
  {
    mode: 'a 503 whose Retry-After does not fit',
    options: {
      only: { name: 'lab.rust', behaviors: [{ kind: 'status', status: 503, retryAfter: '60' }] },
    },
    failure: 'status',
  },
  {
    mode: 'a 429 whose Retry-After does not fit',
    options: {
      only: { name: 'guide', behaviors: [{ kind: 'status', status: 429, retryAfter: '60' }] },
    },
    failure: 'status',
  },
  {
    mode: 'a version that keeps moving',
    options: { portions: [{ kind: 'version', version: MOVED_VERSION }] },
    failure: 'version',
  },
  {
    mode: 'a 403',
    options: { only: { name: 'guide', behaviors: [{ kind: 'status', status: 403 }] } },
    failure: 'access',
  },
];

for (const { mode, options, failure } of API_FAILURE_CASES) {
  await test(`without a copy, when ${mode}, the error is shown and the progress is untouched`, () =>
    expectFailureShown(createContentServer(options), failure));
}

await test('user: null asks for no portion and waits for the sign-in', async () => {
  const server = createContentServer({ session: [{ kind: 'signed-out' }] });
  const harness = await boot(MASTER_STORAGE, server);
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(server.sessionRequests, [SESSION_URL]);
  assert.deepEqual(server.requests, []);
  assert.equal(harness.published.length, 0);
  // Nobody's space is open: the browser forgets whose it was, and nothing else is touched.
  assert.deepEqual(
    harness.storageCalls.filter((call) => !call.startsWith('getItem taller-v2-compartida:')),
    [`removeItem ${REMEMBERED_ACCOUNT}`],
  );
  assert.equal((harness.elements['main']?.innerHTML ?? '').includes('No se pudo cargar'), false);
});

await test('a Content-Version that moves asks for the session again and publishes one version', async () => {
  const server = createContentServer({
    portions: [{ kind: 'version', version: MOVED_VERSION }, { kind: 'serve' }],
  });
  const harness = await boot({}, server);
  assert.deepEqual(harness.errors, []);
  assert.equal(server.sessionRequests.length, 2);
  assert.deepEqual(server.requests, [...PORTION_URLS, ...PORTION_URLS]);
  assert.equal(harness.published.length, 1);
});

await test('a 429 with a Retry-After that fits repeats only that request', async () => {
  const behaviors: ContentBehavior[] = [
    { kind: 'status', status: 429, retryAfter: '1' },
    { kind: 'serve' },
  ];
  const server = createContentServer({ only: { name: 'guide', behaviors } });
  const harness = await boot({}, server);
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(server.requests, [...PORTION_URLS, '/api/guide']);
  assert.equal(harness.published.length, 1);
});

await test('a 401 in a portion asks for the sign-in and shows no error meanwhile', async () => {
  const server = createContentServer({
    only: { name: 'guide', behaviors: [{ kind: 'status', status: 401 }] },
  });
  const harness = await boot(MASTER_STORAGE, server);
  assert.deepEqual(harness.errors, []);
  assert.deepEqual(server.requests, PORTION_URLS);
  assert.equal(harness.published.length, 0);
  assert.deepEqual(harness.storageCalls, []);
  assert.equal((harness.elements['main']?.innerHTML ?? '').includes('No se pudo cargar'), false);
});

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed) process.exit(1);
