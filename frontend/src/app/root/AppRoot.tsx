import { useLayoutEffect, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { AccountStatusLine } from '../../features/progress-sync';
import type { Route } from '../../shared/config/url-grammar';
import AccountRoot from '../account/AccountRoot';
import { bootScreens } from '../boot/boot-screens';
import { failBoot } from '../boot/fail-boot';
import MainScreen from '../boot/MainScreen';
import { getContent, type Content } from '../content/content';
import { appProgressSync } from '../progress-sync/app-progress-sync';
import { appNavigator, chooseLanguage, exportProgress } from '../router/app-navigator';
import type { NavigationState } from '../router/navigator';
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

const CurrentPage = ({ view, page }: NavigationState) => {
  const bootFailed = useStore(bootScreens, (state) => state.main.kind === 'boot-failed');
  if (view === null || bootFailed) return <MainScreen />;
  return (
    <RegionBoundary message={pageFailureMessage(view)} shown={page}>
      {page}
    </RegionBoundary>
  );
};

interface FrameProps {
  readonly view: Route | null;
  readonly content: Content | null;
  readonly children: ReactNode;
}

const Frame = ({ view, content, children }: FrameProps) => {
  const [entryHost, setEntryHost] = useState<HTMLElement | null>(null);
  const [noticeHost, setNoticeHost] = useState<HTMLElement | null>(null);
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
        {children}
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

// It follows the page and not only the view: every drawing may bring the language of a link, which no
// write of the route announces.
const Workshop = () => {
  const view = useStore(appNavigator.state, (state) => state.view);
  const page = useStore(appNavigator.state, (state) => state.page);
  return (
    // The navigation starts once the content is published and the stores are open.
    <Frame view={view} content={view === null ? null : getContent()}>
      <CurrentPage view={view} page={page} />
    </Frame>
  );
};

const SCREEN_ALONE = (
  <main id="main" tabIndex={-1}>
    <MainScreen />
  </main>
);

// The frame of the boot, which reads no content: «Tu cuenta» and «Salir» stay at hand. It has its own
// boundary because React draws a fallback that throws again and again.
const FAILED_WORKSHOP = (
  <RegionBoundary message="No se pudo mostrar el taller." fallback={SCREEN_ALONE}>
    <AppProviders>
      <Frame view={null} content={null}>
        <MainScreen />
      </Frame>
    </AppProviders>
  </RegionBoundary>
);

const AppRoot = () => (
  <RegionBoundary
    message="No se pudo mostrar el taller."
    onFailed={() => void failBoot()}
    fallback={FAILED_WORKSHOP}
  >
    <AppProviders>
      <Workshop />
    </AppProviders>
  </RegionBoundary>
);

export default AppRoot;
