import type { FunctionComponent } from 'react';
import type { Exercise, ExerciseLanguage } from '../../../../entities/exercise';
import type { LabSession } from '../../model/lab-session';
import type { MapFilters } from '../../model/map-selectors';

interface LabMapProps {
  language: ExerciseLanguage;
  catalog: readonly Exercise[];
  filters: MapFilters;
  selectedId: string | null;
  notify: (message: string) => void;
  onSessionChange: (change: (session: LabSession) => LabSession) => void;
  onOpen: (id: string) => void;
}

const LabMap: FunctionComponent<LabMapProps> = () => {
  throw new Error('not implemented');
};

export default LabMap;
