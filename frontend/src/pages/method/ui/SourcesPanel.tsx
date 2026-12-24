import type { FunctionComponent } from 'react';
import type { GuideSource } from '../../../entities/guide';

interface SourcesPanelProps {
  readonly sources: readonly GuideSource[];
}

const SourcesPanel: FunctionComponent<SourcesPanelProps> = () => {
  throw new Error('not implemented');
};

export default SourcesPanel;
