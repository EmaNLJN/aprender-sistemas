import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { leaveForOtherAccount } from '../account/other-account-exit';
import { provideOtherAccountExit } from '../account/other-account-exit-slot';
import AppRoot from '../root/AppRoot';
import { startUrlStateSync } from '../root/url-state';
import { BOOT_STAGES } from './boot-stages';
import { failBoot } from './fail-boot';
import { runBoot } from './run-boot';

export async function startTaller(container: HTMLElement): Promise<void> {
  startUrlStateSync();
  provideOtherAccountExit(leaveForOtherAccount);
  // The boundary of each region says which one could not be drawn.
  const root = createRoot(container, { onCaughtError: () => undefined });
  // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the stages look for the shell: the access makes it inert and the screens take the focus
  flushSync(() => root.render(<AppRoot />));
  try {
    await runBoot(BOOT_STAGES);
  } catch (error) {
    console.error('No se pudo iniciar el taller.', error);
    await failBoot();
  }
}
