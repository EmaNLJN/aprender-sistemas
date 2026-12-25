import { createContext, use } from 'react';
import { reloadDocument } from '../../../shared/lib/reload-document';

// What a page does when the sign-in it asked for ends with another account (F13 FR-016). The app
// provides one for the whole document; alone, it only reloads.
export const OtherAccountExitContext = createContext<() => void>(reloadDocument);

export function useOtherAccountExit(): () => void {
  return use(OtherAccountExitContext);
}
