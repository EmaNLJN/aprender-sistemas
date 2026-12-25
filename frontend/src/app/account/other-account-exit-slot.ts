import { reloadDocument } from '../../shared/lib/reload-document';

// The lab is bundled apart, without the engine (spec 021, FR-014): the account root, which is
// there whenever the lab has an account to run as, puts the exit of the document in here.
let exit: () => void = reloadDocument;

export function provideOtherAccountExit(leave: () => void): void {
  exit = leave;
}

export function takeOtherAccountExit(): void {
  exit();
}
