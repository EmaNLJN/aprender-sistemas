import { countCompletedSteps, routeStore, trackSteps } from './src/entities/guide';
import {
  assertImportSize,
  createProgressBackup,
  importFailureNotice,
} from './src/features/progress-backup';
import {
  isLinkLanguage,
  readLinkQuery,
  viewFromHash,
  withLanguageQuery,
} from './src/shared/config/url-grammar';
import { downloadBlob } from './src/shared/lib/download-file';
import { escapeHtml } from './src/shared/lib/escape-html';
import { normalizeSearchText } from './src/shared/lib/normalize-search-text';
function campaignConfig() {
  return {
    exercises: window.TallerLab.getExercises(),
    worlds: { rust: window.RUST_CAMPAIGN || [], go: window.GO_CAMPAIGN || [] },
  };
}

let started = false;
export function startApp() {
  if (started) throw new Error('startApp ya se llamó: el arranque corre una sola vez.');
  started = true;
  window.TallerLab.init();
  const data = window.GUIDE_DATA;
  const $ = (query, root = document) => root.querySelector(query);
  const $$ = (query, root = document) => [...root.querySelectorAll(query)];
  // Nunca escribe al cargar: la primera escritura es una acción del alumno.
  routeStore.open(data);
  const routeState = () => routeStore.getProgress();
  const filters = { query: '', language: 'all', category: 'all', cost: 'all', favorites: false };
  const campaignInit = window.TallerCampaignEngine?.init(
    campaignConfig(),
    window.TallerLab?.exportState(),
  );
  const systemsInit = window.TallerSystems?.init();
  // Los avisos de todos los almacenes se muestran juntos; ninguno pisa a otro.
  const loadNotices = [
    routeStore.loadWarning(),
    campaignInit?.loadWarning,
    systemsInit?.loadWarning,
    window.TallerLab?.loadWarning?.(),
  ].filter(Boolean);
  function syncLinkedLanguage() {
    const params = readLinkQuery(location.search);
    if (viewFromHash(location.hash) === 'sistemas' && isLinkLanguage(params.language))
      routeState().language = params.language;
    if (viewFromHash(location.hash) === 'campana')
      for (const lang of ['rust', 'go'])
        if (
          (lang === 'rust' ? window.RUST_CAMPAIGN : window.GO_CAMPAIGN)?.some(
            (world) => world.id === params.world,
          )
        )
          routeState().language = lang;
    const linked = window.TallerLab?.getExercises().find((item) => item.id === params.exercise);
    if (viewFromHash(location.hash) === 'laboratorio' && linked)
      routeState().language = linked.language;
  }
  syncLinkedLanguage();
  let currentView = viewFromHash(location.hash);
  let toastTimeout;
  function save() {
    return routeStore.save();
  }
  function updateSaveLabel() {
    $('#save-label').textContent = routeStore.storageAvailable()
      ? 'Guardado en este navegador'
      : 'Exportá para conservar tu avance';
  }
  function toast(message) {
    clearTimeout(toastTimeout);
    $('#toast').textContent = message;
    $('#toast').classList.add('visible');
    toastTimeout = setTimeout(() => $('#toast').classList.remove('visible'), 4500);
  }
  function toggleItem(collection, id) {
    const index = collection.indexOf(id);
    if (index === -1) collection.push(id);
    else collection.splice(index, 1);
  }
  const stepsFor = () => trackSteps(data.tracks[routeState().language]);
  const completedCount = () => countCompletedSteps(stepsFor(), routeState().completed);
  const languageName = () => (routeState().language === 'rust' ? 'Rust' : 'Go');
  function syncShell() {
    document.body.dataset.language = routeState().language;
    $$('[data-language]').forEach((button) =>
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.language === routeState().language),
      ),
    );
    $$('[data-view]').forEach((link) => {
      if (link.dataset.view === currentView) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const done = completedCount(),
      total = stepsFor().length;
    $('#sidebar-language').textContent = languageName().toUpperCase();
    $('#sidebar-completed').textContent = `${done} de ${total}`;
    $('#sidebar-percent').textContent = `${Math.round((done / total) * 100)}%`;
    $('#sidebar-progress').value = done;
    $('#sidebar-progress').max = total;
    $('#resource-count').textContent = String(data.resources.length);
    updateSaveLabel();
  }
  function render() {
    window.TallerLab?.unmount();
    window.TallerAtlas?.unmount();
    window.TallerRoute?.unmount();
    window.TallerCampaign?.unmount();
    window.TallerSystems?.unmount();
    window.TallerProjectPage.unmount();
    window.TallerCampaign?.refresh();
    syncShell();
    const renderers = {
      recorrido: () => '',
      campana: () => '',
      sistemas: () => '',
      atlas: () => '',
      laboratorio: () => '',
      biblioteca: renderLibrary,
      proyecto: () => '',
      metodo: renderMethod,
    };
    $('#main').innerHTML = renderers[currentView]();
    if (currentView === 'recorrido')
      window.TallerRoute.mount($('#main'), routeState().language, toast);
    if (currentView === 'campana')
      window.TallerCampaign.mount($('#main'), routeState().language, toast);
    if (currentView === 'sistemas')
      window.TallerSystems.mount($('#main'), routeState().language, toast);
    if (currentView === 'atlas') window.TallerAtlas.mount($('#main'), routeState().language);
    if (currentView === 'proyecto')
      window.TallerProjectPage.mount($('#main'), routeState().language);
    if (currentView === 'laboratorio')
      window.TallerLab.mount($('#main'), routeState().language, toast);
    if (currentView === 'biblioteca') renderResourceResults();
  }
  function renderLibrary() {
    return `<div class="page-heading"><div class="eyebrow"><span class="eyebrow-line"></span> RECURSOS CON INTENCIÓN</div><h1>Una biblioteca.<br><em>Tu propia ruta.</em></h1><p>Todo lo que revisamos, en un lugar. Elegí según lo que necesitás hoy; guardá tus favoritos para volver sin buscar de nuevo.</p></div>
    <div class="filter-bar"><label class="search-wrap"><span aria-hidden="true">⌕</span><input id="resource-search" type="search" value="${escapeHtml(filters.query)}" placeholder="Buscar un recurso, tema o formato…" aria-label="Buscar recursos"></label><select id="filter-language" aria-label="Filtrar por lenguaje"><option value="all">Todos los lenguajes</option><option value="rust" ${filters.language === 'rust' ? 'selected' : ''}>Rust</option><option value="go" ${filters.language === 'go' ? 'selected' : ''}>Go</option></select><select id="filter-cost" aria-label="Filtrar por acceso"><option value="all">Cualquier acceso</option><option value="gratis" ${filters.cost === 'gratis' ? 'selected' : ''}>Acceso gratuito</option><option value="mixto" ${filters.cost === 'mixto' ? 'selected' : ''}>Gratis + pago</option></select></div>
    <div class="filter-secondary"><div class="filter-chips" role="group" aria-label="Tipo de recurso">${[
      ['all', 'Todos'],
      ['ejercicios', 'Ejercicios'],
      ['proyectos', 'Proyectos'],
      ['lectura', 'Lectura'],
      ['herramientas', 'Herramientas'],
    ]
      .map(
        ([value, label]) =>
          `<button class="filter-chip" data-action="category" data-category="${value}" aria-pressed="${filters.category === value}">${label}</button>`,
      )
      .join(
        '',
      )}</div><label class="favorite-filter"><input id="filter-favorites" type="checkbox" ${filters.favorites ? 'checked' : ''}> Solo mis favoritos</label></div><p id="resource-results-label" class="resource-results-label" role="status" aria-live="polite"></p><div id="resource-grid" class="resource-grid"></div><p class="resource-notice">Accesos y modalidades revisados el 2 de octubre de 2026. Los recursos externos necesitan conexión y pueden cambiar. Los precios no se fijan aquí: revisá las condiciones de cada sitio.</p>`;
  }
  function renderResourceResults() {
    const query = normalizeSearchText(filters.query.trim());
    const resources = data.resources.filter(
      (resource) =>
        (!query ||
          normalizeSearchText(
            [
              resource.title,
              resource.description,
              resource.why,
              resource.format,
              ...resource.languages,
            ].join(' '),
          ).includes(query)) &&
        (filters.language === 'all' ||
          resource.languages.includes(filters.language) ||
          resource.languages.includes('both')) &&
        (filters.category === 'all' || resource.category === filters.category) &&
        (filters.cost === 'all' || resource.cost === filters.cost) &&
        (!filters.favorites || routeState().favorites.includes(resource.id)),
    );
    $('#resource-results-label').textContent =
      `${resources.length} de ${data.resources.length} recursos · abrí cada uno a tu ritmo`;
    $('#resource-grid').innerHTML = resources.length
      ? resources
          .map(
            (resource) =>
              `<article class="resource-card"><div class="resource-top"><div class="resource-tags"><span class="pill ${resource.featured ? 'accent' : ''}">${resource.languages.includes('both') ? 'Go + Rust' : resource.languages.map((language) => (language === 'rust' ? 'Rust' : 'Go')).join(' + ')}</span><span class="pill">${resource.cost === 'gratis' ? 'Gratis' : 'Gratis + pago'}</span>${resource.featured ? '<span class="pill accent">Elegido para vos</span>' : ''}</div><button class="favorite-button" data-action="favorite" data-id="${escapeHtml(resource.id)}" aria-label="${routeState().favorites.includes(resource.id) ? 'Quitar de' : 'Guardar en'} favoritos: ${escapeHtml(resource.title)}" aria-pressed="${routeState().favorites.includes(resource.id)}">${routeState().favorites.includes(resource.id) ? '★' : '☆'}</button></div><h2>${escapeHtml(resource.title)}</h2><div class="resource-format">${escapeHtml(resource.format)}</div><p>${escapeHtml(resource.description)}</p><p class="resource-fit"><strong>Para vos:</strong> ${escapeHtml(resource.why)}</p><details><summary>Antes de empezar</summary><p>${escapeHtml(resource.caveat)}</p></details><a class="resource-link" href="${escapeHtml(resource.url)}" target="_blank" rel="noopener noreferrer">Explorar recurso <span aria-hidden="true">↗</span><span class="sr-only"></span></a></article>`,
          )
          .join('')
      : '<div class="empty-state"><h2>Ningún recurso con esos filtros.</h2><p>Probá otro término o volvé a ver la biblioteca completa.</p><button class="button secondary" data-action="clear-filters">Limpiar filtros</button></div>';
  }
  function tutorPrompt() {
    return `Estoy aprendiendo ${languageName()} y ya sé programar. Me interesan los sistemas y el rendimiento. Tengo ${routeState().minutes} minutos. Trabajemos un concepto con un ejercicio pequeño relacionado con archivos, memoria o redes.\n\nPrimero pedime predecir qué va a pasar y justificarlo. Esperá mi intento. Después dame una pista por vez, sin escribir ni modificar mi solución.\n\nCuando aparezca una duda de API, consultá Context7 o documentación oficial y enlazá la fuente. Si no tenés acceso, decímelo. Al terminar, pedime resolver una variante y explicar qué aprendí.\n\nMi próximo paso: ${routeState().notes[routeState().language].next || 'elegir un desafío pequeño del recorrido.'}`;
  }
  const progressBackup = createProgressBackup({
    guide: data,
    areas: {
      route: routeStore,
      lab: {
        exportState: () => window.TallerLab?.exportState(),
        planImport: (raw) => window.TallerLab.planImport(raw),
        applyImport: (plan) => window.TallerLab.applyImport(plan),
        reset: () => window.TallerLab?.reset(),
        backups: () => window.TallerLab?.backups?.() ?? [],
      },
      campaign: {
        exportState: () => window.TallerCampaignEngine?.exportState(),
        planImport: (raw) => window.TallerCampaignEngine.planImport(raw),
        applyImport: (plan) => window.TallerCampaignEngine.applyImport(plan),
        reset: async () => (await window.TallerCampaignEngine?.reset())?.removed,
        backups: () => window.TallerCampaignEngine?.backups?.() ?? [],
        syncDerivedSeals: () => window.TallerCampaign?.sync(),
      },
      systems: {
        exportState: () => window.TallerSystemsEngine?.exportState(),
        planImport: (raw) => window.TallerSystemsEngine.planImport(raw),
        applyImport: (plan) => window.TallerSystemsEngine.applyImport(plan),
        reset: async () => (await window.TallerSystemsEngine?.reset())?.removed,
        backups: () => window.TallerSystemsEngine?.backups?.() ?? [],
        syncDerivedSeals: () => window.TallerSystems?.sync(),
      },
    },
    sessionResets: [
      () => window.TallerSystems?.resetSimulations(),
      () => window.TallerRoute?.resetTimer(),
    ],
  });
  function backupsPanel() {
    const backups = progressBackup.listBackups();
    if (!backups.length) return '';
    const items = backups
      .map(
        ({ area, key, text }) =>
          `<li><strong>${escapeHtml(area)}</strong> · ${escapeHtml(key)} · ${(text.length / 1024).toFixed(1)} KB <button class="button secondary" data-action="download-backup" data-key="${escapeHtml(key)}" aria-label="Descargar respaldo de ${escapeHtml(area)}: ${escapeHtml(key)}">Descargar</button></li>`,
      )
      .join('');
    return `<section class="method-panel notes-panel"><h2>Respaldos de seguridad.</h2><p>Cuando esta versión no pudo leer parte de tu progreso, guardó acá el texto original. Descargalo antes de borrar los datos del navegador; «Borrar mi progreso» también los elimina.</p><ul class="source-list">${items}</ul></section>`;
  }
  // Vuelve a leer la ranura al hacer clic: el texto descargado es el vigente, no el de la última vista.
  function downloadBackup(key) {
    const file = progressBackup.readBackup(key);
    if (!file) return;
    downloadBlob(new Blob([file.text], { type: 'application/json' }), file.fileName);
    toast('Respaldo descargado.');
  }
  function renderMethod() {
    return `<div class="page-heading"><div class="eyebrow"><span class="eyebrow-line"></span> HACER ESPACIO PARA APRENDER</div><h1>Menos inercia.<br><em>Más curiosidad.</em></h1><p>No necesitás una tarde libre. Necesitás un problema pequeño y un lugar al que volver. Esta es una propuesta flexible, no una obligación diaria.</p></div><div class="method-grid"><section class="method-panel"><h2>Una sesión de 25 minutos.</h2><ol class="routine"><li><span class="routine-time">03′</span><span><strong>Recordá sin mirar.</strong><br>Reconstruí una idea de la sesión anterior.</span></li><li><span class="routine-time">17′</span><span><strong>Escribí, ejecutá, probá.</strong><br>Un ejercicio o una modificación pequeña. Si te trabás, buscá una pista concreta.</span></li><li><span class="routine-time">05′</span><span><strong>Dejá un hilo para volver.</strong><br>Anotá qué entendiste y el siguiente paso exacto.</span></li></ol><p style="margin:22px 0 0">¿Día complicado? Cinco minutos para un test o una pregunta también cuentan. Si elegís otra duración, adaptá los bloques sin apuro.</p></section><section class="method-panel"><h2>Aprender con intención.</h2><ul><li>Elegí un curso principal y un proyecto.</li><li>Después de resolver, cambiá una condición.</li><li>De vez en cuando, volvé a escribir algo desde cero.</li><li>Usá la IA para preguntas y pistas. Probá desactivar la generación de bloques completos durante los ejercicios.</li><li>Medí avance por lo que podés explicar y demostrar.</li></ul></section></div><section class="method-panel notes-panel"><h2>Tu bitácora de ${languageName()}.</h2><div class="notes-grid"><label><span class="field-label">Lo que entendí / lo que todavía me cuesta</span><textarea id="note-learned" data-note="learned" maxlength="20000" placeholder="Hoy entendí por qué…">${escapeHtml(routeState().notes[routeState().language].learned)}</textarea></label><label><span class="field-label">La próxima vez voy a…</span><textarea id="note-next" data-note="next" maxlength="20000" placeholder="Dejá una acción concreta: escribir un test para…">${escapeHtml(routeState().notes[routeState().language].next)}</textarea></label></div><p id="note-state" class="note-state">${routeStore.storageAvailable() ? 'Tus notas se guardan automáticamente en este navegador.' : 'El guardado no está disponible. Exportá tu avance al terminar.'}</p></section><section class="method-panel notes-panel"><h2>Un tutor que te haga pensar.</h2><p>Copiá este pedido en tu asistente. Context7 aporta documentación; el asistente acompaña con preguntas. El acceso a Context7 depende de las herramientas de ese asistente.</p><blockquote class="tutor-prompt" id="tutor-prompt">${escapeHtml(tutorPrompt())}</blockquote><button class="button secondary" data-action="copy-prompt">Copiar pedido para mi tutor <span aria-hidden="true">↗</span></button></section><section class="method-panel notes-panel"><h2>Las fuentes, a mano.</h2><p>La selección combina sitios originales y experiencias de comunidad. Los hilos son opiniones, no un consenso. Las duraciones del recorrido son propuestas de esta guía.</p><ul class="source-list">${data.sources.map((source) => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)} ↗</a><p>${escapeHtml(source.note)}</p></li>`).join('')}</ul></section>${backupsPanel()}<section class="method-panel notes-panel"><h2>Tu progreso te pertenece.</h2><p>Pasos, favoritos, respuestas y notas se guardan en este navegador. Incluyen también XP, sellos e insignias de campaña, más los talleres, notas y etapas de Sistemas. No se sincronizan entre dispositivos. Si cambiás de navegador, movés el archivo o borrás sus datos, exportá antes una copia.</p><div class="data-actions"><button class="button secondary" data-action="export">Exportar progreso</button><button class="button secondary" data-action="import">Importar una copia</button><button class="text-button" data-action="reset">Borrar mi progreso</button></div><p class="data-explainer">Importar combina los pasos y favoritos. Para notas y respuestas del mismo tema, conserva los valores de la copia importada. El temporizador no forma parte del respaldo.</p></section>`;
  }
  function exportProgress() {
    const file = progressBackup.exportProgress();
    downloadBlob(new Blob([file.text], { type: 'application/json' }), file.fileName);
    toast('Copia de progreso exportada.');
  }
  async function copyPrompt() {
    const prompt = tutorPrompt();
    try {
      await navigator.clipboard.writeText(prompt);
      toast('Pedido copiado. Pegalo en tu asistente.');
    } catch {
      const field = document.createElement('textarea');
      field.value = prompt;
      field.style.position = 'fixed';
      field.style.top = '-1000px';
      document.body.appendChild(field);
      field.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (error) {
        void error; /* Selection fallback remains available below. */
      }
      field.remove();
      if (copied) toast('Pedido copiado.');
      else {
        const range = document.createRange();
        range.selectNodeContents($('#tutor-prompt'));
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        toast('Texto seleccionado. Usá Copiar en tu navegador.');
      }
    }
  }
  $('#main').addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'favorite') {
      toggleItem(routeState().favorites, button.dataset.id);
      save();
      renderResourceResults();
      $(`[data-action="favorite"][data-id="${button.dataset.id}"]`)?.focus({ preventScroll: true });
    }
    if (action === 'category') {
      filters.category = button.dataset.category;
      $$('[data-action="category"]').forEach((item) =>
        item.setAttribute('aria-pressed', String(item.dataset.category === filters.category)),
      );
      renderResourceResults();
    }
    if (action === 'clear-filters') {
      Object.assign(filters, {
        query: '',
        language: 'all',
        category: 'all',
        cost: 'all',
        favorites: false,
      });
      render();
      $('#resource-search').focus();
    }
    if (action === 'copy-prompt') copyPrompt();
    if (action === 'download-backup') downloadBackup(button.dataset.key);
    if (action === 'export') exportProgress();
    if (action === 'import') $('#import-file').click();
    if (action === 'reset') $('#confirm-dialog').showModal();
  });
  $('#main').addEventListener('change', (event) => {
    const target = event.target;
    if (target.id === 'filter-language') {
      filters.language = target.value;
      renderResourceResults();
    }
    if (target.id === 'filter-cost') {
      filters.cost = target.value;
      renderResourceResults();
    }
    if (target.id === 'filter-favorites') {
      filters.favorites = target.checked;
      renderResourceResults();
    }
  });
  $('#main').addEventListener('input', (event) => {
    const target = event.target;
    if (target.id === 'resource-search') {
      filters.query = target.value;
      renderResourceResults();
    }
    if (target.dataset.note) {
      routeState().notes[routeState().language][target.dataset.note] = target.value;
      save();
      $('#note-state').textContent = routeStore.storageAvailable()
        ? 'Guardado. Tu próxima sesión ya tiene un punto de partida.'
        : 'No se pudo guardar. Exportá tu avance al terminar.';
      $('#tutor-prompt').textContent = tutorPrompt();
    }
  });
  $$('[data-language]').forEach((button) =>
    button.addEventListener('click', () => {
      if (routeState().language === button.dataset.language) return;
      routeState().language = button.dataset.language;
      history.replaceState(
        null,
        '',
        withLanguageQuery(new URL(location.href), currentView, routeState().language),
      );
      save();
      render();
      toast(`Recorrido de ${languageName()}. Tu otro avance sigue guardado.`);
    }),
  );
  $('.skip-link').addEventListener('click', (event) => {
    event.preventDefault();
    $('#main').focus();
    $('#main').scrollIntoView({ block: 'start' });
  });
  let lastNavigation = location.href;
  function navigateFromLocation() {
    if (lastNavigation === location.href) return;
    syncLinkedLanguage();
    currentView = viewFromHash(location.hash);
    render();
    lastNavigation = location.href;
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('#main').focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', navigateFromLocation);
  window.addEventListener('popstate', navigateFromLocation);
  $('#export-progress').addEventListener('click', exportProgress);
  $('#cancel-reset').addEventListener('click', () => $('#confirm-dialog').close());
  $('#confirm-reset').addEventListener('click', async () => {
    const { notice } = await progressBackup.resetAll();
    save();
    $('#confirm-dialog').close();
    render();
    toast(notice);
  });
  $('#import-file').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      assertImportSize(file.size);
      const plan = progressBackup.planImport(await file.text());
      const { notice } = await progressBackup.applyImport(plan);
      render();
      toast(notice);
    } catch (error) {
      toast(importFailureNotice(error));
    }
    event.target.value = '';
  });
  routeStore.changes.subscribe(() => syncShell());
  render();
  if (loadNotices.length) toast(loadNotices.join(' · '));
}
