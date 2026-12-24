let leavingByChoice = false;

export function reloadWasChosen(): boolean {
  return leavingByChoice;
}

export function reloadDocument(): void {
  leavingByChoice = true;
  window.location.reload();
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
  if (loadsAnotherWorkshopDocument(new URL(destination, current), current)) leavingByChoice = true;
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
