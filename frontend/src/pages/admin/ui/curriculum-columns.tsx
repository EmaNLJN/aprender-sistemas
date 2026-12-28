import type { ReactNode } from 'react';
import type { ContentTitles } from '../model/content-titles';
import { formatCount, formatMaybe } from '../model/usage-format';
import {
  IMPORTED_LABEL,
  MARK_KIND_LABELS,
  OPERATION_LABELS,
  OUTCOME_KEYS,
  OUTCOME_LABELS,
  RETIRED_MARK,
  catalogLabel,
  languageLabel,
  levelLabel,
} from '../model/usage-labels';
import type {
  CatalogStats,
  ExerciseStats,
  RouteMark,
  RouteQuiz,
  WorkshopStats,
  WorldStats,
} from '../model/usage-types';
import Distribution from './Distribution';
import RateCell from './RateCell';
import type { StatsColumn } from './StatsTable';

export type OpenExercise = (exercise: ExerciseStats, opener: HTMLButtonElement) => void;

function named(title: string, id: string, retired: boolean): ReactNode {
  return (
    <>
      {title}
      {title === id ? null : <span className="usage-id">{` (${id})`}</span>}
      {retired ? <span className="admin-mark">{` ${RETIRED_MARK}`}</span> : null}
    </>
  );
}

export function catalogKey(catalog: CatalogStats): string {
  return `${catalog.catalog}-${catalog.language}-${catalog.level ?? ''}`;
}

export const CATALOG_HEADER: StatsColumn<CatalogStats> = {
  header: 'Catálogo',
  cell: (catalog) =>
    [
      catalogLabel(catalog.catalog),
      languageLabel(catalog.language),
      catalog.level === null ? '' : levelLabel(catalog.level),
    ]
      .filter((part) => part !== '')
      .join(' · '),
};

export const CATALOG_COLUMNS: readonly StatsColumn<CatalogStats>[] = [
  { header: 'Ejercicios activos', cell: (catalog) => formatCount(catalog.activeExercises) },
  { header: 'Empezaron', cell: (catalog) => formatCount(catalog.studentsStarted) },
  {
    header: 'Resolvieron al menos uno',
    cell: (catalog) => (
      <RateCell
        numerator={catalog.studentsSolved}
        n={catalog.studentsStarted}
        label={`Resolvieron al menos uno de ${catalogLabel(catalog.catalog)}`}
      />
    ),
  },
  { header: 'Mediana de resueltos', cell: (catalog) => formatMaybe(catalog.solvedMedian) },
  {
    header: 'Parte resuelta',
    cell: (catalog) => (
      <RateCell
        numerator={catalog.solvedMedian ?? 0}
        n={catalog.activeExercises}
        sample={catalog.studentsStarted}
        label={`Parte resuelta de ${catalogLabel(catalog.catalog)}`}
      />
    ),
  },
];

export function exerciseHeader(titles: ContentTitles): StatsColumn<ExerciseStats> {
  return {
    header: 'Ejercicio',
    cell: (exercise) =>
      named(titles.exercise(exercise.exerciseId), exercise.exerciseId, exercise.retired),
  };
}

export function exerciseColumns(
  titles: ContentTitles,
  onOpen: OpenExercise,
): readonly StatsColumn<ExerciseStats>[] {
  const title = (exercise: ExerciseStats): string => titles.exercise(exercise.exerciseId);
  return [
    { header: 'Empezaron', cell: (exercise) => formatCount(exercise.studentsStarted) },
    { header: 'Resueltos en el servidor', cell: (exercise) => formatCount(exercise.solved.server) },
    { header: 'Resueltos importados', cell: (exercise) => formatCount(exercise.solved.imported) },
    ...OUTCOME_KEYS.map((key): StatsColumn<ExerciseStats> => ({
      header: OUTCOME_LABELS[key],
      cell: (exercise) => formatCount(exercise.attempts[key]),
    })),
    {
      header: OPERATION_LABELS.infraError,
      cell: (exercise) => formatCount(exercise.operations.infraError),
    },
    {
      header: OPERATION_LABELS.canceled,
      cell: (exercise) => formatCount(exercise.operations.canceled),
    },
    { header: IMPORTED_LABEL, cell: (exercise) => formatCount(exercise.importedAttempts) },
    {
      header: 'Mediana de intentos (resolvieron · no)',
      cell: (exercise) =>
        `${formatMaybe(exercise.attemptsMedian.solved)} · ${formatMaybe(exercise.attemptsMedian.unsolved)}`,
    },
    {
      header: 'Asistidos',
      cell: (exercise) => (
        <RateCell
          numerator={exercise.help.assisted}
          n={exercise.studentsStarted}
          label={`Asistidos en ${title(exercise)}`}
        />
      ),
    },
    {
      header: 'Vieron la solución',
      cell: (exercise) => (
        <RateCell
          numerator={exercise.help.solutionSeen}
          n={exercise.studentsStarted}
          label={`Vieron la solución de ${title(exercise)}`}
        />
      ),
    },
    {
      header: 'Predicción',
      cell: (exercise) => (
        <RateCell
          numerator={exercise.prediction.correct}
          n={exercise.prediction.answered}
          label={`Acierto de la predicción de ${title(exercise)}`}
        />
      ),
    },
    {
      header: 'Detalle',
      cell: (exercise) => (
        <button
          type="button"
          className="button secondary small"
          onClick={(event) => onOpen(exercise, event.currentTarget)}
        >
          {`Ver ${title(exercise)}`}
        </button>
      ),
    },
  ];
}

export function worldHeader(titles: ContentTitles): StatsColumn<WorldStats> {
  return {
    header: 'Mundo',
    cell: (world) => named(titles.world(world.worldId), world.worldId, world.retired),
  };
}

export function worldColumns(titles: ContentTitles): readonly StatsColumn<WorldStats>[] {
  return [
    { header: 'Lenguaje', cell: (world) => languageLabel(world.language) },
    { header: 'Nivel', cell: (world) => levelLabel(world.level) },
    { header: 'Ejercicios', cell: (world) => formatCount(world.exercises) },
    { header: 'Filas resueltas', cell: (world) => formatCount(world.solvedRows) },
    { header: 'Alumnos con sellos', cell: (world) => formatCount(world.studentsWithSeals) },
    {
      header: 'Checkpoint',
      cell: (world) => (
        <RateCell
          numerator={world.checkpoint.passed}
          n={world.checkpoint.answered}
          label={`Checkpoint aprobado en ${titles.world(world.worldId)}`}
        />
      ),
    },
    {
      header: 'Opciones',
      cell: (world) => (
        <Distribution
          owner="world"
          ownerId={world.worldId}
          spread={world.checkpoint}
          label={`Opciones del checkpoint de ${titles.world(world.worldId)}`}
        />
      ),
    },
  ];
}

export function workshopHeader(titles: ContentTitles): StatsColumn<WorkshopStats> {
  return {
    header: 'Taller',
    cell: (workshop) =>
      named(titles.workshop(workshop.workshopId), workshop.workshopId, workshop.retired),
  };
}

export function workshopColumns(titles: ContentTitles): readonly StatsColumn<WorkshopStats>[] {
  const title = (workshop: WorkshopStats): string => titles.workshop(workshop.workshopId);
  return [
    { header: 'Lenguaje', cell: (workshop) => languageLabel(workshop.language) },
    { header: 'Nivel', cell: (workshop) => levelLabel(workshop.level) },
    { header: 'Empezaron', cell: (workshop) => formatCount(workshop.studentsStarted) },
    {
      header: 'Sellaron el código',
      cell: (workshop) => (
        <RateCell
          numerator={workshop.codeSealed}
          n={workshop.studentsStarted}
          label={`Sellaron el código de ${title(workshop)}`}
        />
      ),
    },
    {
      header: 'Predicción',
      cell: (workshop) => (
        <RateCell
          numerator={workshop.prediction.correct}
          n={workshop.prediction.answered}
          label={`Acierto de la predicción de ${title(workshop)}`}
        />
      ),
    },
    {
      header: 'Opciones',
      cell: (workshop) => (
        <Distribution
          owner="workshop"
          ownerId={workshop.workshopId}
          spread={workshop.prediction}
          label={`Opciones de la predicción de ${title(workshop)}`}
        />
      ),
    },
    { header: 'Mediana de etapas', cell: (workshop) => formatMaybe(workshop.stepsMarkedMedian) },
    {
      header: 'Mediana de objetivos',
      cell: (workshop) => formatMaybe(workshop.objectivesObservedMedian),
    },
  ];
}

export function markHeader(titles: ContentTitles): StatsColumn<RouteMark> {
  return { header: 'Marca', cell: (mark) => titles.routeItem(mark.kind, mark.itemKey) };
}

export const MARK_COLUMNS: readonly StatsColumn<RouteMark>[] = [
  { header: 'Tipo', cell: (mark) => MARK_KIND_LABELS[mark.kind] },
  { header: 'Alumnos', cell: (mark) => formatCount(mark.students) },
];

export function quizHeader(titles: ContentTitles): StatsColumn<RouteQuiz> {
  return { header: 'Pregunta', cell: (quiz) => titles.routeItem('step', quiz.stepId) };
}

export function quizColumns(titles: ContentTitles): readonly StatsColumn<RouteQuiz>[] {
  return [
    { header: 'Respuestas', cell: (quiz) => formatCount(quiz.answered) },
    {
      header: 'Opciones',
      cell: (quiz) => (
        <Distribution
          owner="step"
          ownerId={quiz.stepId}
          spread={quiz}
          label={`Opciones de la pregunta de ${titles.routeItem('step', quiz.stepId)}`}
        />
      ),
    },
  ];
}
