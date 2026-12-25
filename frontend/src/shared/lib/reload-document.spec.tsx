import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ReloadModule = typeof import('./reload-document');

let module: ReloadModule;

beforeEach(async () => {
  vi.resetModules();
  module = await import('./reload-document');
  window.history.replaceState(null, '', '/taller/#proyecto');
});

afterEach(() => vi.unstubAllGlobals());

describe('reloadDocument', () => {
  it('marks the choice before the reload starts', () => {
    const seenByTheReload: unknown[] = [];
    vi.stubGlobal('window', {
      location: { reload: () => seenByTheReload.push(module.chosenExit()) },
      addEventListener: () => undefined,
    });
    expect(module.chosenExit()).toBeNull();
    module.reloadDocument();
    expect(seenByTheReload).toEqual(['reload']);
  });
});

describe('noteDeparture', () => {
  it.each(['?mundo=rust-world-1#campana', '/taller/otra', '?#laboratorio', '/taller/'])(
    'takes going to %s as a chosen exit',
    (destination) => {
      module.noteDeparture(destination);
      expect(module.chosenExit()).toBe('link');
    },
  );

  it.each(['#campana', '/taller/#', 'https://doc.rust-lang.org/book/', 'mailto:ana@example.org'])(
    'does not take %s as an exit of the workshop to another of its documents',
    (destination) => {
      module.noteDeparture(destination);
      expect(module.chosenExit()).toBeNull();
    },
  );
});

describe('how long a choice lasts', () => {
  afterEach(() => vi.useRealTimers());

  it('is worth the `beforeunload` of its exit and no other', () => {
    vi.useFakeTimers();
    module.noteDeparture('/taller/otra');
    window.dispatchEvent(new Event('beforeunload'));
    expect(module.chosenExit()).toBe('link');
    vi.runAllTimers();
    expect(module.chosenExit()).toBeNull();
  });

  it('does not come back with a page restored by «Atrás»', () => {
    module.noteDeparture('/taller/otra');
    window.dispatchEvent(new Event('pageshow'));
    expect(module.chosenExit()).toBeNull();
  });
});

describe('a link on a browser without the storage of the tab', () => {
  it.each([
    [
      'throws',
      (): never => {
        throw new DOMException('Storage is blocked', 'SecurityError');
      },
    ],
    ['is missing', () => null],
  ])('is not a chosen exit when reading it %s: the next page finds nothing', (_case, read) => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(read as unknown as () => Storage);
    module.noteDeparture('/taller/otra');
    expect(module.chosenExit()).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('watchFollowedLinks', () => {
  function link(attributes: Record<string, string>): HTMLAnchorElement {
    const anchor = document.createElement('a');
    for (const [name, value] of Object.entries(attributes)) anchor.setAttribute(name, value);
    anchor.append(document.createElement('span'));
    document.body.append(anchor);
    return anchor;
  }

  // jsdom cannot navigate: the click is cancelled once the module has seen it.
  const stayHere = (event: Event): void => event.preventDefault();

  function click(element: Element, init: MouseEventInit = {}): void {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  }

  beforeEach(() => {
    module.watchFollowedLinks(window);
    window.addEventListener('click', stayHere);
  });

  afterEach(() => {
    window.removeEventListener('click', stayHere);
    document.body.replaceChildren();
  });

  it('takes a plain click inside a link to another document as a chosen exit', () => {
    click(link({ href: '?#laboratorio' }).firstElementChild!);
    expect(module.chosenExit()).toBe('link');
  });

  it.each([
    ['another tab', { href: '/taller/otra', target: '_blank' }, {}],
    ['a download', { href: '/taller/otra', download: 'copia.json' }, {}],
    ['a change of fragment', { href: '#campana' }, {}],
    ['another site', { href: 'https://doc.rust-lang.org/' }, {}],
    ['Control and click', { href: '/taller/otra' }, { ctrlKey: true }],
    ['Command and click', { href: '/taller/otra' }, { metaKey: true }],
    ['Shift and click', { href: '/taller/otra' }, { shiftKey: true }],
    ['Alt and click', { href: '/taller/otra' }, { altKey: true }],
    ['the middle button', { href: '/taller/otra' }, { button: 1 }],
  ])('does not count %s', (_case, attributes, init) => {
    click(link(attributes), init);
    expect(module.chosenExit()).toBeNull();
  });

  it('does not count a click that the page cancelled', () => {
    const anchor = link({ href: '/taller/otra' });
    anchor.addEventListener('click', (event) => event.preventDefault());
    click(anchor);
    expect(module.chosenExit()).toBeNull();
  });

  it('does not count a click outside a link', () => {
    const button = document.createElement('button');
    document.body.append(button);
    click(button);
    expect(module.chosenExit()).toBeNull();
  });
});
