import { render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from 'zustand';
import type { Route } from '../../shared/config/url-grammar';
import { createNavigator, type Navigator, type NavigatorSteps } from './navigator';

type NavigationEvent = 'hashchange' | 'popstate';

function fakeEnvironment(address: string) {
  const log: string[] = [];
  const listeners = new Map<NavigationEvent, () => void>();
  const url = new URL(address);
  const location = { href: url.href, hash: url.hash, search: url.search };
  return {
    log,
    location,
    addEventListener(type: NavigationEvent, listener: () => void) {
      listeners.set(type, listener);
      log.push(`listen ${type}`);
    },
    scrollToTop: () => log.push('scroll'),
    focusMain: () => log.push('focus'),
    moveTo(next: string) {
      const moved = new URL(next);
      location.href = moved.href;
      location.hash = moved.hash;
      location.search = moved.search;
    },
    fire(type: NavigationEvent) {
      listeners.get(type)?.();
    },
  };
}

interface PageProbeProps {
  readonly view: Route;
  readonly log: string[];
}

const PageProbe = ({ view, log }: PageProbeProps) => {
  useLayoutEffect(() => {
    log.push(`mount ${view}`);
    return () => {
      log.push(`unmount ${view}`);
    };
  }, [view, log]);
  return <p>{view}</p>;
};

function recordingSteps(log: string[]): NavigatorSteps {
  return {
    resolve: (route) => route,
    syncLinkedLanguage: (view, search) => log.push(`language ${view}|${search}`),
    leavePages: () => log.push('leave'),
    beforeEachPage: () => log.push('refresh'),
    enter: (view) => {
      log.push(`enter ${view}`);
      return <PageProbe view={view} log={log} />;
    },
  };
}

const PageHost = ({ navigator }: { readonly navigator: Navigator }) =>
  useStore(navigator.state, (state) => state.page);

function mounted(address: string) {
  const environment = fakeEnvironment(address);
  const navigator = createNavigator(environment, recordingSteps(environment.log));
  const { container } = render(<PageHost navigator={navigator} />);
  return { environment, navigator, container };
}

function started(address: string) {
  const workshop = mounted(address);
  workshop.navigator.start();
  workshop.environment.log.length = 0;
  return workshop;
}

describe('the navigator', () => {
  beforeEach(() => {
    // The navigator renders on its own, from the events of the browser.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has no view and listens to nothing until it starts', () => {
    const { environment, navigator } = mounted('http://taller.test/#atlas');
    expect(navigator.state.getState()).toEqual({ view: null, page: null });
    expect(environment.log).toEqual([]);
  });

  it('draws the first page after syncing the language, without moving scroll or focus', () => {
    const { environment, navigator, container } = mounted(
      'http://taller.test/?mundo=go-world-1#campana',
    );

    navigator.start();

    expect(environment.log).toEqual([
      'language campana|?mundo=go-world-1',
      'leave',
      'refresh',
      'enter campana',
      'mount campana',
      'listen hashchange',
      'listen popstate',
    ]);
    expect(navigator.state.getState().view).toBe('campana');
    expect(container).toHaveTextContent('campana');
  });

  it('unmounts the page before the next one enters, and draws it before scroll and focus', () => {
    const { environment } = started('http://taller.test/#recorrido');

    environment.moveTo('http://taller.test/#atlas');
    environment.fire('hashchange');

    expect(environment.log).toEqual([
      'language atlas|',
      'unmount recorrido',
      'leave',
      'refresh',
      'enter atlas',
      'mount atlas',
      'scroll',
      'focus',
    ]);
  });

  it('draws once when popstate and hashchange both arrive for one navigation', () => {
    const { environment } = started('http://taller.test/#recorrido');

    environment.moveTo('http://taller.test/#metodo');
    environment.fire('popstate');
    environment.fire('hashchange');

    expect(environment.log.filter((entry) => entry === 'enter metodo')).toHaveLength(1);
  });

  it('draws nothing when the address did not change', () => {
    const { environment } = started('http://taller.test/#proyecto');

    environment.fire('popstate');

    expect(environment.log).toEqual([]);
  });

  it('leaves the Biblioteca alone when only its query changes', () => {
    const { environment } = started('http://taller.test/#biblioteca');

    environment.moveTo('http://taller.test/?buscar=heap#biblioteca');
    environment.fire('popstate');

    expect(environment.log).toEqual([]);
  });

  it('draws the view it goes to from the Biblioteca', () => {
    const { environment, navigator } = started('http://taller.test/#biblioteca');

    environment.moveTo('http://taller.test/#proyecto');
    environment.fire('hashchange');

    expect(navigator.state.getState().view).toBe('proyecto');
  });

  it('redraws any other view when only the query changes', () => {
    const { environment } = started('http://taller.test/#sistemas');

    environment.moveTo('http://taller.test/?lenguaje=go#sistemas');
    environment.fire('popstate');

    expect(environment.log).toContain('enter sistemas');
  });

  it('redraws the page on screen without syncing the language or moving scroll or focus', () => {
    const { environment, navigator } = started('http://taller.test/#proyecto');

    navigator.redraw();

    expect(environment.log).toEqual([
      'unmount proyecto',
      'leave',
      'refresh',
      'enter proyecto',
      'mount proyecto',
    ]);
  });

  it('redraws nothing before it starts', () => {
    const { environment, navigator } = mounted('http://taller.test/#proyecto');

    navigator.redraw();

    expect(environment.log).toEqual([]);
  });

  it('draws the route that the address resolves to, and keeps the address', () => {
    const environment = fakeEnvironment('http://taller.test/#administracion');
    const navigator = createNavigator(environment, {
      ...recordingSteps(environment.log),
      resolve: (route) => (route === 'administracion' ? 'recorrido' : route),
    });

    navigator.start();

    expect(navigator.state.getState().view).toBe('recorrido');
    expect(environment.log).toContain('enter recorrido');
    expect(environment.location.href).toBe('http://taller.test/#administracion');
  });

  it('has no previous view after entering by a link', () => {
    const { navigator } = started('http://taller.test/#administracion');

    expect(navigator.previous()).toBeNull();
  });

  it('remembers the view that was on screen before this one', () => {
    const { environment, navigator } = started('http://taller.test/#campana');

    environment.moveTo('http://taller.test/#administracion');
    environment.fire('hashchange');

    expect(navigator.previous()).toBe('campana');
  });

  it('keeps the previous view when only the query of the current one changes', () => {
    const { environment, navigator } = started('http://taller.test/#campana');

    environment.moveTo('http://taller.test/#administracion');
    environment.fire('hashchange');
    environment.moveTo('http://taller.test/?mundo=go-world-1#administracion');
    environment.fire('popstate');

    expect(navigator.previous()).toBe('campana');
  });

  it('compares the next navigation with the address it had before the first page', () => {
    const environment = fakeEnvironment('http://taller.test/#laboratorio');
    const navigator = createNavigator(environment, {
      ...recordingSteps(environment.log),
      enter: (view) => {
        environment.log.push(`enter ${view}`);
        environment.moveTo('http://taller.test/?ejercicio=rust-02#laboratorio');
        return <PageProbe view={view} log={environment.log} />;
      },
    });
    navigator.start();
    environment.log.length = 0;

    environment.moveTo('http://taller.test/#laboratorio');
    environment.fire('popstate');

    expect(environment.log).toEqual([]);
  });
});
