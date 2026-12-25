import { reloadDocument } from '../../shared/lib/reload-document';

// The exit needs the synchronization, which needs the store of the lab: the lab takes it from here, and
// startTaller puts it in, so that none of them imports the others in a circle.
let exit: () => void = reloadDocument;

export function provideOtherAccountExit(leave: () => void): void {
  exit = leave;
}

export function takeOtherAccountExit(): void {
  exit();
}
