import { useLayoutEffect, useState } from 'react';
import { useStore } from 'zustand';
import { AccountStatusLine } from '../../features/progress-sync';
import AccountRoot from '../account/AccountRoot';
import { bootScreens } from '../boot/boot-screens';
import { failBoot } from '../boot/fail-boot';
import MainScreen from '../boot/MainScreen';
import { getContent } from '../content/content';
import { appProgressSync } from '../progress-sync/app-progress-sync';
import { appNavigator, chooseLanguage, exportProgress } from '../router/app-navigator';
import { pageFailureMessage } from '../routes/page-entries';
import LanguageSwitch from '../shell/LanguageSwitch';
import { menuCounts, type MenuCounts } from '../shell/menu-counts';
import Shell from '../shell/Shell';
import { useRouteSummary } from '../shell/shell-state';
import Sidebar from '../shell/Sidebar';
import ToastRegion from '../shell/ToastRegion';
import AppProviders from './AppProviders';
import RegionBoundary from './RegionBoundary';

const NO_COUNTS: MenuCounts = {};

const SessionStatus = () => {
  const connecting = useStore(bootScreens, (state) => state.connecting);
  if (!connecting) return null;
  return (
    <section className="empty-state" data-session-gate="loading">
      <p role="status">Conectando con el taller…</p>
    </section>
  );
};

const CurrentPage = () => {
  const view = useStore(appNavigator.state, (state) => state.view);
  const page = useStore(appNavigator.state, (state) => state.page);
  if (view === null || page === null) return <MainScreen />;
  return <RegionBoundary message={pageFailureMessage(view)}>{page}</RegionBoundary>;
};

const Workshop = () => {
  const [entryHost, setEntryHost] = useState<HTMLElement | null>(null);
  const [noticeHost, setNoticeHost] = useState<HTMLElement | null>(null);
  const view = useStore(appNavigator.state, (state) => state.view);
  // The navigation starts once the content is published and the stores are open.
  const content = view === null ? null : getContent();
  const summary = useRouteSummary(content?.guide ?? null, appProgressSync());
  const language = summary?.language ?? null;

  useLayoutEffect(() => {
    if (language !== null) document.body.dataset.language = language;
  }, [language]);

  return (
    <>
      <Shell
        accountEntryRef={setEntryHost}
        noticesRef={setNoticeHost}
        sessionStatus={<SessionStatus />}
        languageSwitch={<LanguageSwitch active={language} onChoose={chooseLanguage} />}
        sidebar={
          <Sidebar
            view={view}
            counts={content && language ? menuCounts(content, language) : NO_COUNTS}
            summary={summary}
            accountStatus={<AccountStatusLine sync={appProgressSync()} />}
            onExport={exportProgress}
          />
        }
      >
        <CurrentPage />
      </Shell>
      <div id="account-root">
        <RegionBoundary message="No se pudo mostrar la cuenta.">
          {entryHost && noticeHost && <AccountRoot entryHost={entryHost} noticeHost={noticeHost} />}
        </RegionBoundary>
      </div>
      <ToastRegion />
    </>
  );
};

const AppRoot = () => (
  <RegionBoundary
    message="No se pudo mostrar el taller."
    onFailed={() => void failBoot()}
    fallback={
      <main id="main" tabIndex={-1}>
        <MainScreen />
      </main>
    }
  >
    <AppProviders>
      <Workshop />
    </AppProviders>
  </RegionBoundary>
);

export default AppRoot;
