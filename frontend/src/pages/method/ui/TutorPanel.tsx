import type { FunctionComponent } from 'react';
import type { RouteStore } from '../../../entities/guide';

interface TutorPanelProps {
  readonly store: RouteStore;
  notify(message: string): void;
}

const TutorPanel: FunctionComponent<TutorPanelProps> = () => {
  throw new Error('not implemented');
};

export default TutorPanel;
