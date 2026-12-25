import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { viewFromHash, type View } from '../../shared/config/url-grammar';

export interface NavigationState {
  // Null until the shell stage starts the navigation.
  readonly view: View | null;
  readonly page: ReactElement | null;
}

export interface NavigatorEnvironment {
  readonly location: Pick<Location, 'href' | 'hash' | 'search'>;
  addEventListener(type: 'hashchange' | 'popstate', listener: () => void): void;
  scrollToTop(): void;
  focusMain(): void;
}

export interface NavigatorSteps {
  syncLinkedLanguage(view: View, search: string): void;
  leavePages(): void;
  beforeEachPage(): void;
  enter(view: View): ReactElement;
}

export interface Navigator {
  readonly state: StoreApi<NavigationState>;
  start(): void;
  redraw(): void;
}

export function createNavigator(
  environment: NavigatorEnvironment,
  steps: NavigatorSteps,
): Navigator {
  const { location } = environment;
  const state = createStore<NavigationState>(() => ({ view: null, page: null }));
  let lastNavigation = '';

  function draw(view: View): void {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the page that leaves cleans up before the next one reads the stores
    flushSync(() => state.setState({ page: null }));
    steps.leavePages();
    steps.beforeEachPage();
    const page = steps.enter(view);
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the page has to exist before it is scrolled and focused
    flushSync(() => state.setState({ view, page }));
  }

  function navigate(): void {
    if (lastNavigation === location.href) return;
    const view = viewFromHash(location.hash);
    // The library follows its own query through nuqs: only a change of view redraws it.
    if (view === 'biblioteca' && state.getState().view === view) return;
    steps.syncLinkedLanguage(view, location.search);
    draw(view);
    lastNavigation = location.href;
    environment.scrollToTop();
    environment.focusMain();
  }

  return {
    state,
    start() {
      const view = viewFromHash(location.hash);
      steps.syncLinkedLanguage(view, location.search);
      lastNavigation = location.href;
      draw(view);
      environment.addEventListener('hashchange', navigate);
      environment.addEventListener('popstate', navigate);
    },
    redraw() {
      const { view } = state.getState();
      if (view !== null) draw(view);
    },
  };
}
