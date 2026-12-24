import { countCompletedSteps, routeStore, trackSteps } from './src/entities/guide';
import { watchSync } from './src/app/legacy/watch-sync';
import {
  isLinkLanguage,
  readLinkQuery,
  viewFromHash,
  withLanguageQuery,
} from './src/shared/config/url-grammar';
import { downloadJsonFile } from './src/shared/lib/download-file';
function campaignConfig() {
  return {
    exercises: window.TallerLab.getExercises(),
    worlds: { rust: window.RUST_CAMPAIGN || [], go: window.GO_CAMPAIGN || [] },
  };
}

let started = false;
export function startApp(progressBackup) {
  if (started) throw new Error('startApp ya se llamó: el arranque corre una sola vez.');
  started = true;
  window.TallerLab.init();
  const data = window.GUIDE_DATA;
  const $ = (query, root = document) => root.querySelector(query);
  const $$ = (query, root = document) => [...root.querySelectorAll(query)];
  // Nunca escribe al cargar: la primera escritura es una acción del alumno.
  routeStore.open(data);
  const routeState = () => routeStore.getProgress();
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
    window.TallerLibrary?.unmount();
    window.TallerCampaign?.unmount();
    window.TallerSystems?.unmount();
    window.TallerProjectPage.unmount();
    window.TallerMethodPage.unmount();
    window.TallerCampaign?.refresh();
    syncShell();
    $('#main').innerHTML = '';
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
    if (currentView === 'biblioteca') window.TallerLibrary.mount($('#main'));
    if (currentView === 'metodo')
      window.TallerMethodPage.mount($('#main'), toast, progressBackup, redraw);
  }
  function exportProgress() {
    downloadJsonFile(progressBackup.exportProgress());
    toast('Copia de progreso exportada.');
  }
  function syncLanguageQuery() {
    const url = withLanguageQuery(new URL(location.href), currentView, routeState().language);
    // nuqs drops the filters it has not written yet when it sees a foreign replaceState.
    if (url.href !== location.href) history.replaceState(null, '', url);
  }
  // A reset that ends after leaving Método may change the language of the view on screen.
  function redraw() {
    syncLanguageQuery();
    render();
    if (document.activeElement === document.body) $('#main').focus({ preventScroll: true });
  }
  $$('[data-language]').forEach((button) =>
    button.addEventListener('click', () => {
      if (routeState().language === button.dataset.language) return;
      routeState().language = button.dataset.language;
      syncLanguageQuery();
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
    // The library follows its own query through nuqs: only a change of view redraws it.
    if (currentView === 'biblioteca' && viewFromHash(location.hash) === currentView) return;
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
  routeStore.changes.subscribe(() => syncShell());
  render();
  if (loadNotices.length) toast(loadNotices.join(' · '));
  watchSync({ notify: toast, onModeChange: updateSaveLabel });
}
