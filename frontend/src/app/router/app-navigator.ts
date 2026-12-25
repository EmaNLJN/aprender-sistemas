import type { GuideLanguage } from '../../entities/guide';
import { withLanguageQuery } from '../../shared/config/url-grammar';
import { downloadJsonFile } from '../../shared/lib/download-file';
import { getContent } from '../content/content';
import { labApi } from '../lab/lab-api';
import { appProgressBackup } from '../progress-backup/app-progress-backup';
import { refreshCampaign } from '../routes/page-engines';
import { enterPage, leavePages } from '../routes/page-entries';
import { currentLanguage, saveRoute, setLanguageInMemory } from '../shell/shell-state';
import { notify } from '../shell/toast';
import { linkedLanguage } from './linked-language';
import { createNavigator } from './navigator';

const focusMain = (): void => {
  const main = document.getElementById('main');
  // A page that took the focus as it opened keeps it.
  if (main !== null && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
};

export const appNavigator = createNavigator(
  {
    location: window.location,
    addEventListener: (type, listener) => window.addEventListener(type, listener),
    scrollToTop: () => window.scrollTo({ top: 0, behavior: 'instant' }),
    focusMain,
  },
  {
    syncLinkedLanguage(view, search) {
      const language = linkedLanguage(view, search, {
        worlds: getContent().campaign,
        exerciseLanguage: (id) =>
          labApi.getExercises().find((exercise) => exercise.id === id)?.language,
      });
      if (language !== null) setLanguageInMemory(language);
    },
    leavePages,
    beforeEachPage: refreshCampaign,
    enter: (view) => enterPage(view, { language: currentLanguage(), notify, redraw }),
  },
);

function syncLanguageQuery(): void {
  const { view } = appNavigator.state.getState();
  if (view === null) return;
  const url = withLanguageQuery(new URL(location.href), view, currentLanguage());
  // nuqs drops the filters it has not written yet when it sees a foreign replaceState.
  if (url.href !== location.href) history.replaceState(null, '', url);
}

// A reset that ends after leaving Método may change the language of the view on screen.
function redraw(): void {
  syncLanguageQuery();
  appNavigator.redraw();
  if (document.activeElement === document.body) focusMain();
}

const LANGUAGE_NAMES: Readonly<Record<GuideLanguage, string>> = { rust: 'Rust', go: 'Go' };

export function chooseLanguage(language: GuideLanguage): void {
  if (appNavigator.state.getState().view === null || currentLanguage() === language) return;
  setLanguageInMemory(language);
  syncLanguageQuery();
  saveRoute();
  appNavigator.redraw();
  notify(`Recorrido de ${LANGUAGE_NAMES[language]}. Tu otro avance sigue guardado.`);
}

export function exportProgress(): void {
  if (appNavigator.state.getState().view === null) return;
  downloadJsonFile(appProgressBackup().exportProgress());
  notify('Copia de progreso exportada.');
}
