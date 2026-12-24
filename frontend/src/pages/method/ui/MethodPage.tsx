import type { FunctionComponent } from 'react';
import type { GuideSource, RouteStore } from '../../../entities/guide';
import type { ProgressBackup } from '../../../features/progress-backup';

export interface MethodPageProps {
  readonly sources: readonly GuideSource[];
  readonly progressBackup: ProgressBackup;
  readonly store?: RouteStore;
  notify(message: string): void;
}

const MethodPage: FunctionComponent<MethodPageProps> = () => {
  throw new Error('not implemented');
};

export default MethodPage;
