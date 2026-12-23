import type { Exercise } from '../../../entities/exercise';
import type { LabRecords, MapFilters } from './map-selectors';

export interface MapStats {
  solved: number;
  due: number;
  points: number;
  topics: number;
  extras: number;
  visible: Exercise[];
  next: Exercise | undefined;
}

export const mapStats: (
  exercises: readonly Exercise[],
  records: LabRecords,
  filters: MapFilters,
  now: number,
) => MapStats = () => {
  throw new Error('not implemented');
};

export const filterStatus: (count: number, filters: MapFilters) => string = () => {
  throw new Error('not implemented');
};
