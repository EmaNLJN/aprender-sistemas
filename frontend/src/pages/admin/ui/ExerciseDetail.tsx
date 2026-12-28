import { useEffect, useRef } from 'react';
import { countNoun, formatCount } from '../model/usage-format';
import {
  CONFIDENCE_KEYS,
  CONFIDENCE_LABELS,
  NOTHING_TO_SHOW,
  SOURCE_CURRENT,
  SOURCE_HISTORY,
} from '../model/usage-labels';
import type { ExerciseStats, PeriodMeta } from '../model/usage-types';
import AggregateNotes from './AggregateNotes';
import { useContentTitles } from './content-titles-context';
import Distribution from './Distribution';
import { named } from './named';
import RateCell from './RateCell';
import StatsTable from './StatsTable';

interface ExerciseDetailProps {
  readonly exercise: ExerciseStats;
  readonly period: PeriodMeta;
  readonly generatedAt: string;
  onBack(): void;
}

const ExerciseDetail = ({ exercise, period, generatedAt, onBack }: ExerciseDetailProps) => {
  const titles = useContentTitles();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const name = titles.exercise(exercise.exerciseId);
  const { prediction, confidence, help } = exercise;
  const assessed = confidence.again + confidence.practice + confidence.confident;

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <div className="usage-view">
      <button type="button" className="button secondary" onClick={onBack}>
        Volver a Ejercicios
      </button>
      <h3 ref={titleRef} tabIndex={-1}>
        {named(name, exercise.exerciseId, exercise.retired)}
      </h3>
      <AggregateNotes period={period} generatedAt={generatedAt} withGranularity={false} />
      <StatsTable
        title="Pruebas"
        note={`Fuente: ${SOURCE_HISTORY}.`}
        rows={exercise.tests}
        rowKey={(test) => test.testKey}
        rowHeader={{
          header: 'Prueba',
          cell: (test) => titles.test(exercise.exerciseId, test.testKey),
        }}
        columns={[
          { header: 'Veredictos', cell: (test) => formatCount(test.verdicts) },
          { header: 'Falló', cell: (test) => formatCount(test.fail) },
          { header: 'No llegó a correr', cell: (test) => formatCount(test.missing) },
        ]}
      />
      <div className="usage-block">
        <h4>Predicción</h4>
        <p className="usage-note">{`Fuente: ${SOURCE_CURRENT}.`}</p>
        {prediction.answered === 0 ? (
          <p className="usage-note">{NOTHING_TO_SHOW}</p>
        ) : (
          <>
            <p>
              Acertaron:{' '}
              <RateCell
                numerator={prediction.correct}
                n={prediction.answered}
                label={`Acierto de la predicción de ${name}`}
              />
            </p>
            <Distribution
              owner="exercise"
              ownerId={exercise.exerciseId}
              spread={prediction}
              label={`Opciones elegidas en la predicción de ${name}`}
            />
          </>
        )}
      </div>
      <StatsTable
        title="Autoevaluación"
        note={`Fuente: ${SOURCE_CURRENT}.`}
        rows={CONFIDENCE_KEYS}
        rowKey={(key) => key}
        rowHeader={{ header: 'Autoevaluación', cell: (key) => CONFIDENCE_LABELS[key] }}
        columns={[
          {
            header: 'Alumnos',
            cell: (key) => (
              <RateCell numerator={confidence[key]} n={assessed} label={CONFIDENCE_LABELS[key]} />
            ),
          },
        ]}
      />
      <StatsTable
        title="Pistas reveladas"
        note={`Fuente: ${SOURCE_CURRENT}.`}
        rows={help.hintsRevealed}
        rowKey={(count) => String(count.hints)}
        rowHeader={{ header: 'Pistas', cell: (count) => countNoun(count.hints, 'pista', 'pistas') }}
        columns={[{ header: 'Alumnos', cell: (count) => formatCount(count.students) }]}
      />
    </div>
  );
};

export default ExerciseDetail;
