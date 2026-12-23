import {
  isDueForReview,
  isSolved,
  practicePointsOf,
  type Exercise,
} from '../../../entities/exercise';
import {
  isExtraChallenge,
  matchesMapFilters,
  todayChallenge,
  type LabRecords,
  type MapFilters,
} from './map-selectors';

export interface MapStats {
  solved: number;
  due: number;
  points: number;
  topics: number;
  extras: number;
  visible: Exercise[];
  next: Exercise | undefined;
}

export function mapStats(
  exercises: readonly Exercise[],
  records: LabRecords,
  filters: MapFilters,
  now: number,
): MapStats {
  return {
    solved: exercises.filter((exercise) => isSolved(records[exercise.id])).length,
    due: exercises.filter((exercise) => isDueForReview(records[exercise.id], now)).length,
    points: exercises.reduce((sum, exercise) => sum + practicePointsOf(records[exercise.id]), 0),
    topics: new Set(exercises.map((exercise) => exercise.topicId)).size,
    extras: exercises.filter(isExtraChallenge).length,
    visible: exercises.filter((exercise) => matchesMapFilters(exercise, records, filters, now)),
    next: todayChallenge(exercises, records, filters, now),
  };
}

export function filterStatus(count: number, filters: MapFilters): string {
  const search = filters.query ? ' para tu búsqueda' : '';
  const extras = filters.extraOnly ? ' · ampliación Clásicos y sistemas' : '';
  return `${count} desafíos visibles${search}${extras}.`;
}
