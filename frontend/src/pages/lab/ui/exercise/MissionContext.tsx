import type { FunctionComponent } from 'react';
import type { MissionContextView } from '../../model/mission-bridges';

interface MissionContextProps {
  context: MissionContextView;
  typeLabel: string;
}

const MissionContext: FunctionComponent<MissionContextProps> = () => {
  throw new Error('not implemented');
};

export default MissionContext;
