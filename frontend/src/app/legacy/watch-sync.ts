import {
  currentProgressSync,
  watchSyncToasts,
  watchUnloadGuard,
} from '../../features/progress-sync';
import { reloadWasChosen, watchFollowedLinks } from '../../shared/lib/reload-document';

interface SyncAwareShell {
  notify(message: string): void;
  onModeChange(): void;
}

// What the legacy shell shows of the synchronization, until the React shell takes it (F10b).
export function watchSync({ notify, onModeChange }: SyncAwareShell): void {
  const sync = currentProgressSync();
  if (sync === null) return;
  watchSyncToasts(sync.state, notify);
  watchFollowedLinks(window);
  watchUnloadGuard(sync.state, window, reloadWasChosen);
  sync.state.subscribe((state, previous) => {
    if (state.mode !== previous.mode) onModeChange();
  });
}
