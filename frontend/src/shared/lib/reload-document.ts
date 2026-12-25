export type ChosenExit = 'reload' | 'link';

let chosen: ChosenExit | null = null;

export function chosenExit(): ChosenExit | null {
  return chosen;
}

function forgetExit(): void {
  chosen = null;
}

// Later, so that whoever else hears this `beforeunload` still knows the choice.
function forgetAfterThisUnload(): void {
  setTimeout(forgetExit);
}

// The page may never leave, or may come back with «Atrás»: a choice is worth one `beforeunload`.
function chooseExit(exit: ChosenExit): void {
  chosen = exit;
  window.addEventListener('beforeunload', forgetAfterThisUnload, { once: true });
  window.addEventListener('pageshow', forgetExit, { once: true });
}

export function reloadDocument(): void {
  chooseExit('reload');
  window.location.reload();
}

// The next document of the workshop finds the changes of this one in the storage of the tab.
export function tabStorageAnswers(): boolean {
  try {
    window.sessionStorage.getItem('');
    return true;
  } catch {
    return false;
  }
}

const withoutFragment = (url: URL): string => url.href.split('#')[0];

function loadsAnotherWorkshopDocument(destination: URL, current: URL): boolean {
  if (destination.origin !== current.origin) return false;
  const onlyMovesToFragment =
    destination.href.includes('#') && withoutFragment(destination) === withoutFragment(current);
  return !onlyMovesToFragment;
}

export function noteDeparture(destination: string): void {
  const current = new URL(window.location.href);
  const leaves = loadsAnotherWorkshopDocument(new URL(destination, current), current);
  if (leaves && tabStorageAnswers()) chooseExit('link');
}

function followsInThisTab(event: MouseEvent): boolean {
  const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  return !event.defaultPrevented && event.button === 0 && !opensElsewhere;
}

// On the window: by then the page has had its chance to cancel the click.
export function watchFollowedLinks(page: Window): void {
  page.addEventListener('click', (event) => {
    if (!followsInThisTab(event) || !(event.target instanceof Element)) return;
    const link = event.target.closest('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;
    if (link.target !== '' || link.hasAttribute('download')) return;
    noteDeparture(link.href);
  });
}
