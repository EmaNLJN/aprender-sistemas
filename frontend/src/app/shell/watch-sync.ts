import {
  currentProgressSync,
  watchSyncToasts,
  watchUnloadGuard,
} from '../../features/progress-sync';
import { chosenExit, watchFollowedLinks } from '../../shared/lib/reload-document';

export function watchSync(notify: (message: string) => void): void {
  const sync = currentProgressSync();
  if (sync === null) return;
  watchSyncToasts(sync.state, notify);
  watchFollowedLinks(window);
  watchUnloadGuard(sync.state, window, chosenExit);
}
