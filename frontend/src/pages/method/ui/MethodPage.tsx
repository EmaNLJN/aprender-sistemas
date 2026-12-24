import { useStore } from 'zustand';
import { routeStore, type GuideSource, type RouteStore } from '../../../entities/guide';
import type { ProgressBackup } from '../../../features/progress-backup';
import BackupsPanel from './BackupsPanel';
import JournalPanel from './JournalPanel';
import MethodIntro from './MethodIntro';
import ProgressPanel from './ProgressPanel';
import SourcesPanel from './SourcesPanel';
import TutorPanel from './TutorPanel';

export interface MethodPageProps {
  readonly sources: readonly GuideSource[];
  readonly progressBackup: ProgressBackup;
  readonly store?: RouteStore;
  notify(message: string): void;
  reloadDocument(): void;
  redraw(): void;
}

const MethodPage = ({
  sources,
  progressBackup,
  store = routeStore,
  notify,
  reloadDocument,
  redraw,
}: MethodPageProps) => {
  useStore(store.changes, (state) => state.revision);
  return (
    <>
      <MethodIntro />
      <JournalPanel store={store} />
      <TutorPanel store={store} notify={notify} />
      <SourcesPanel sources={sources} />
      <BackupsPanel progressBackup={progressBackup} notify={notify} />
      <ProgressPanel
        progressBackup={progressBackup}
        store={store}
        notify={notify}
        reloadDocument={reloadDocument}
        redraw={redraw}
      />
    </>
  );
};

export default MethodPage;
