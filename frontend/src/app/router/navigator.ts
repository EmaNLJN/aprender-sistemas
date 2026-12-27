import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { routeFromHash, type Route } from '../../shared/config/url-grammar';

export interface NavigationState {
  // Null until the shell stage starts the navigation.
  readonly view: Route | null;
  readonly page: ReactElement | null;
}

export interface NavigatorEnvironment {
  readonly location: Pick<Location, 'href' | 'hash' | 'search'>;
  addEventListener(type: 'hashchange' | 'popstate', listener: () => void): void;
  scrollToTop(): void;
  focusMain(): void;
}

export interface NavigatorSteps {
  // The route that an address shows, which may not be the one it asks for.
  resolve(route: Route): Route;
  syncLinkedLanguage(view: Route, search: string): void;
  leavePages(): void;
  beforeEachPage(): void;
  enter(view: Route): ReactElement;
}

export interface Navigator {
  readonly state: StoreApi<NavigationState>;
  start(): void;
  redraw(): void;
  // The last other view that was on screen, or null if this one is the first.
  previous(): Route | null;
}

export function createNavigator(
  environment: NavigatorEnvironment,
  steps: NavigatorSteps,
): Navigator {
  const { location } = environment;
  const state = createStore<NavigationState>(() => ({ view: null, page: null }));
  let lastNavigation = '';
  let previous: Route | null = null;

  function draw(view: Route): void {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the page that leaves cleans up before the next one reads the stores
    flushSync(() => state.setState({ page: null }));
    steps.leavePages();
    steps.beforeEachPage();
    const page = steps.enter(view);
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the page has to exist before it is scrolled and focused
    flushSync(() => state.setState({ view, page }));
  }

  function viewFromLocation(): Route {
    return steps.resolve(routeFromHash(location.hash));
  }

  function navigate(): void {
    if (lastNavigation === location.href) return;
    const view = viewFromLocation();
    const shown = state.getState().view;
    // The library follows its own query through nuqs: only a change of view redraws it.
    if (view === 'biblioteca' && shown === view) return;
    if (view !== shown) previous = shown;
    steps.syncLinkedLanguage(view, location.search);
    draw(view);
    lastNavigation = location.href;
    environment.scrollToTop();
    environment.focusMain();
  }

  return {
    state,
    start() {
      const view = viewFromLocation();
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
    previous: () => previous,
  };
}
