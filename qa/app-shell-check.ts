/* Caracterización de app.js: el shell, la carga del recorrido y la exportación.
 * node qa/app-shell-check.ts
 * Ejecuta el contenido y app.js sobre un DOM falso mínimo (sin dependencias) y adaptadores
 * falsos que registran sus llamadas. Fija el comportamiento vigente (ADR 0003: carga sin
 * escritura, respaldo antes de perder datos y avisos acumulados). Importar y «Borrar todo»
 * los cubren las specs de features/progress-backup y de pages/method.
 * Los valores esperados están escritos a mano desde el contrato del respaldo y de content.js.
 */
import assert from 'node:assert/strict';
import {
  BACKUP_KEY,
  STORAGE_KEY,
  buildHarness,
  campaignExport,
  createHarness,
  exportedProgress,
  labExport,
  startShell,
  systemsExport,
} from './lib/app-shell-harness.ts';

const localProgress = {
  version: 1,
  language: 'go',
  completed: ['rust-ownership', 'go-save'],
  milestones: ['go-memory'],
  favorites: ['rustlings'],
  quizAnswers: { 'rust-ownership': 1, 'go-save': 0 },
  notes: {
    rust: { learned: 'rust local aprendido', next: 'rust local siguiente' },
    go: { learned: 'go local aprendido', next: 'go local siguiente' },
  },
  minutes: 45,
};

let passed = 0;
let failed = 0;
async function test(name: string, run: () => Promise<void> | void): Promise<void> {
  try {
    await run();
    passed++;
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    failed++;
    process.stderr.write(`FAIL ${name}\n${(error as Error).stack}\n`);
  }
}

await test('a) exportar: Blob JSON con el recorrido en la raíz y los adaptadores', async () => {
  const harness = buildHarness({ stored: localProgress });
  const exported = await exportedProgress(harness);
  assert.deepEqual(exported, {
    version: 1,
    language: 'go',
    completed: ['rust-ownership', 'go-save'],
    milestones: ['go-memory'],
    favorites: ['rustlings'],
    quizAnswers: { 'rust-ownership': 1, 'go-save': 0 },
    notes: localProgress.notes,
    minutes: 45,
    lab: labExport,
    campaign: campaignExport,
    systems: systemsExport,
    exportedAt: '2026-03-04T05:06:07.000Z',
  });
  assert.equal(harness.blobs[0]?.options.type, 'application/json');
  assert.deepEqual(Object.keys(exported), [
    'version',
    'language',
    'completed',
    'milestones',
    'favorites',
    'quizAnswers',
    'notes',
    'minutes',
    'lab',
    'campaign',
    'systems',
    'exportedAt',
  ]);
});

await test('a) exportar: descarga taller-progreso-AAAA-MM-DD.json y avisa', async () => {
  const harness = buildHarness({ stored: localProgress });
  await exportedProgress(harness);
  const link = harness.downloads[0];
  assert.ok(link);
  assert.equal(link.download, 'taller-progreso-2026-03-04.json');
  assert.equal(link.href, 'blob:fake-1');
  assert.equal(link.clicks, 1);
  assert.equal(link.isConnected, false);
  assert.equal(harness.toast(), 'Copia de progreso exportada.');
  assert.deepEqual(harness.revoked, []);
  const revoke = harness.timers.find((timer) => timer.delay === 1000);
  assert.ok(revoke, 'falta el temporizador que libera la URL');
  revoke.callback();
  assert.deepEqual(harness.revoked, ['blob:fake-1']);
});

const unknownProgress = {
  version: 1,
  language: 'go',
  completed: ['paso-desconocido', 'go-save'],
  milestones: ['go-memory', 'go-inexistente'],
  favorites: ['favorito-inexistente', 'go-tour'],
  quizAnswers: { 'go-save': 1, 'paso-desconocido': 0 },
  notes: { go: { learned: 42, next: 'sigo con tests' } },
  minutes: 99,
};
const droppedNotice =
  'Se descartaron 6 registros del recorrido que esta versión no reconoce; se conservó una copia en taller-learning-v1:respaldo.';

await test('f) cargar no escribe taller-learning-v1, ni siquiera con datos que se descartan', () => {
  const raw = JSON.stringify(unknownProgress);
  const harness = buildHarness({ storedRaw: raw });
  assert.equal(harness.storage.get(STORAGE_KEY), raw);
  const empty = buildHarness();
  assert.equal(empty.storage.has(STORAGE_KEY), false);
  assert.equal(empty.storage.has(BACKUP_KEY), false);
  assert.equal(empty.toast(), '');
});

await test('f) con descartes: respaldo con el texto original, aviso y estado podado en memoria', async () => {
  const raw = JSON.stringify(unknownProgress);
  const harness = buildHarness({ storedRaw: raw });
  assert.equal(harness.storage.get(BACKUP_KEY), raw);
  assert.equal(harness.toast(), droppedNotice);
  const exported = await exportedProgress(harness);
  assert.equal(exported.language, 'go');
  assert.deepEqual(exported.completed, ['go-save']);
  assert.deepEqual(exported.milestones, ['go-memory']);
  assert.deepEqual(exported.favorites, ['go-tour']);
  assert.deepEqual(exported.quizAnswers, { 'go-save': 1 });
  assert.deepEqual(exported.notes, {
    rust: { learned: '', next: '' },
    go: { learned: '', next: 'sigo con tests' },
  });
  assert.equal(exported.minutes, 25);
});

await test('f) la primera acción del alumno guarda el estado podado y conserva el respaldo', () => {
  const raw = JSON.stringify(unknownProgress);
  const harness = buildHarness({ storedRaw: raw });
  void harness.languageButtons[0]?.dispatch('click');
  assert.equal(harness.storedState().language, 'rust');
  assert.deepEqual(harness.storedState().completed, ['go-save']);
  assert.equal(harness.storage.get(BACKUP_KEY), raw);
});

await test('f) un respaldo previo no se pisa al cargar datos con descartes', () => {
  const harness = buildHarness({
    storedRaw: JSON.stringify(unknownProgress),
    backup: 'respaldo anterior',
  });
  assert.equal(harness.storage.get(BACKUP_KEY), 'respaldo anterior');
});

await test('f) JSON ilegible: respaldo, aviso y la clave queda intacta', async () => {
  const harness = buildHarness({ storedRaw: '{roto' });
  assert.equal(harness.storage.get(BACKUP_KEY), '{roto');
  assert.equal(harness.storage.get(STORAGE_KEY), '{roto');
  assert.equal(
    harness.toast(),
    'No se pudo leer el progreso del recorrido guardado; se conservó una copia en taller-learning-v1:respaldo.',
  );
  const exported = await exportedProgress(harness);
  assert.equal(exported.language, 'rust');
  assert.deepEqual(exported.completed, []);
});

await test('f) una copia de otra forma o versión avisa y arranca con valores por defecto', async () => {
  for (const stored of ['no es un objeto de progreso', { ...localProgress, version: 2 }]) {
    const harness = buildHarness({ stored });
    assert.equal(
      harness.toast(),
      'No se pudo leer el progreso del recorrido guardado; se conservó una copia en taller-learning-v1:respaldo.',
    );
    assert.equal(harness.storage.get(BACKUP_KEY), JSON.stringify(stored));
    assert.deepEqual((await exportedProgress(harness)).completed, []);
  }
});

await test('f) con el almacenamiento bloqueado: aviso de no disponible y la app funciona', async () => {
  const harness = buildHarness({ blocked: true });
  assert.equal(
    harness.toast(),
    'No se pudo leer o guardar el avance. Podés exportarlo al terminar.',
  );
  assert.equal(harness.elements['save-label']?.textContent, 'Exportá para conservar tu avance');
  assert.deepEqual((await exportedProgress(harness)).completed, []);
});

await test('avisos: los de campaña y laboratorio se muestran juntos en un único toast', () => {
  const harness = buildHarness({
    warnings: { campaign: 'Aviso de campaña.', lab: 'Aviso del laboratorio.' },
  });
  assert.equal(harness.toast(), 'Aviso de campaña. · Aviso del laboratorio.');
});

await test('avisos: recorrido, campaña, Sistemas y laboratorio se acumulan sin perder ninguno', () => {
  const harness = buildHarness({
    storedRaw: '{roto',
    warnings: { campaign: 'C.', systems: 'S.', lab: 'L.' },
  });
  assert.equal(
    harness.toast(),
    'No se pudo leer el progreso del recorrido guardado; se conservó una copia en taller-learning-v1:respaldo. · C. · S. · L.',
  );
});

await test('almacén: un guardado de otro consumidor actualiza el pie', () => {
  const harness = buildHarness({ stored: localProgress, writesBlocked: true });
  assert.equal(harness.elements['save-label']?.textContent, 'Guardado en este navegador');

  harness.toggleFavorite('go-tour');

  assert.equal(harness.elements['save-label']?.textContent, 'Exportá para conservar tu avance');
});

await test('almacén: quitar un favorito y vaciar una nota se conservan al recargar', async () => {
  const harness = buildHarness({ stored: localProgress });
  harness.toggleFavorite('rustlings');
  harness.writeNote('learned', '');
  const reloaded = buildHarness({ storedRaw: harness.storage.get(STORAGE_KEY) ?? '' });
  const exported = await exportedProgress(reloaded);
  assert.deepEqual(exported.favorites, []);
  assert.deepEqual(exported.notes, {
    rust: localProgress.notes.rust,
    go: { learned: '', next: 'go local siguiente' },
  });
});

await test('almacén: un cambio de otra pestaña se fusiona y gana el idioma y los minutos de esta', async () => {
  const harness = buildHarness({ stored: localProgress });
  // Otra pestaña guardó un estado válido distinto, con un paso más, otro idioma y otros minutos.
  const otherTab = {
    ...localProgress,
    language: 'rust',
    minutes: 15,
    completed: [...localProgress.completed, 'rust-first-session'],
  };
  harness.storage.set(STORAGE_KEY, JSON.stringify(otherTab));
  harness.toggleFavorite('go-tour');
  const saved = harness.storedState();
  assert.deepEqual(saved.completed, ['rust-ownership', 'go-save', 'rust-first-session']);
  assert.deepEqual(saved.favorites, ['rustlings', 'go-tour']);
  assert.equal(saved.language, 'go');
  assert.equal(saved.minutes, 45);
});

await test('almacén: sin ranuras libres y con la clave ilegible, guardar no escribe y la etiqueta avisa', async () => {
  const occupied = Object.fromEntries(
    ['-2', '-3', '-4', '-5'].map((suffix) => [`${BACKUP_KEY}${suffix}`, `copia ajena${suffix}`]),
  );
  const harness = buildHarness({
    storedRaw: '{roto',
    backup: 'copia ajena',
    extraStorage: occupied,
  });
  assert.equal(harness.elements['save-label']?.textContent, 'Exportá para conservar tu avance');
  await harness.languageButtons[1]?.dispatch('click');
  assert.equal(harness.storage.get(STORAGE_KEY), '{roto');
  assert.equal(harness.elements['save-label']?.textContent, 'Exportá para conservar tu avance');
});

await test('accesibilidad: aria-pressed marca el idioma activo y aria-current la vista activa', async () => {
  const rust = buildHarness({ hash: '#proyecto' });
  assert.deepEqual(
    rust.languageButtons.map((button) => button.getAttribute('aria-pressed')),
    ['true', 'false'],
  );
  assert.deepEqual(
    rust.viewLinks.map((link) => link.getAttribute('aria-current')),
    [null, 'page'],
  );
  const go = buildHarness({ stored: localProgress });
  assert.deepEqual(
    go.languageButtons.map((button) => button.getAttribute('aria-pressed')),
    ['false', 'true'],
  );
  assert.deepEqual(
    go.viewLinks.map((link) => link.getAttribute('aria-current')),
    ['page', null],
  );
});

await test('shell: al cargar se inicializan campaña y Sistemas y se sincroniza la barra lateral', () => {
  const harness = buildHarness({ hash: '#proyecto' });
  assert.ok(harness.calls.includes('CampaignEngine.init'));
  assert.ok(harness.calls.includes('Systems.init'));
  assert.equal(harness.elements['sidebar-language']?.textContent, 'RUST');
  assert.equal(harness.elements['sidebar-completed']?.textContent, '0 de 12');
  assert.equal(harness.context.document.body.dataset.language, 'rust');
});

await test('shell: una escritura del recorrido desde una página actualiza el pie, la barra lateral y el idioma', () => {
  const harness = buildHarness({ stored: localProgress, writesBlocked: true });
  assert.equal(harness.elements['sidebar-language']?.textContent, 'GO');
  harness.writeNote('learned', 'nota nueva');
  assert.equal(harness.elements['save-label']?.textContent, 'Exportá para conservar tu avance');
  harness.resetRoute();
  assert.equal(harness.elements['sidebar-language']?.textContent, 'RUST');
  assert.equal(harness.elements['sidebar-completed']?.textContent, '0 de 12');
  assert.equal(harness.context.document.body.dataset.language, 'rust');
});

await test('startApp calls the adapters in order and then renders', () => {
  const harness = createHarness({ hash: '#laboratorio' });
  startShell(harness);
  const startup = [
    'Lab.init',
    'CampaignEngine.init',
    'Systems.init',
    'Lab.loadWarning',
    'Lab.mount',
  ];
  assert.deepEqual(
    harness.calls.filter((name) => startup.includes(name)),
    startup,
  );
});

await test('a second startApp call fails and adds no timer or listener', () => {
  const harness = createHarness();
  const progressBackup = startShell(harness);
  const timersBefore = harness.timers.length;
  const intervalsBefore = harness.intervalCount();
  const listenersBefore = harness.listenerCount();
  assert.throws(
    () => harness.shell?.startApp(progressBackup),
    (error: unknown) =>
      (error as Error).message === 'startApp ya se llamó: el arranque corre una sola vez.',
  );
  assert.equal(harness.timers.length, timersBefore);
  assert.equal(harness.intervalCount(), intervalsBefore);
  assert.equal(harness.listenerCount(), listenersBefore);
});

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed) process.exit(1);
