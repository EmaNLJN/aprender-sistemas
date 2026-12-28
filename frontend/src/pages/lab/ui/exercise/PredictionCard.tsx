import {
  ensureRecord,
  labStore,
  predictionPatch,
  type Exercise,
  type LabRecord,
} from '../../../../entities/exercise';
import { saveLab, syncAfterPrediction } from '../../model/mission-engines';
import { viewOf } from '../../model/record-view';

interface PredictionCardProps {
  exercise: Exercise;
  record: LabRecord;
  notify: (message: string) => void;
}

const PredictionFeedback = ({ exercise, record }: Omit<PredictionCardProps, 'notify'>) => {
  const { prediction } = viewOf(record);
  if (prediction === undefined) return null;
  const correct = prediction === exercise.prediction.answer;
  return (
    <p className="exercise-verdict">
      <strong>{correct ? 'Esa es la idea.' : 'Veamos qué cambia.'}</strong>{' '}
      {exercise.prediction.explanation}
    </p>
  );
};

const PredictionCard = ({ exercise, record, notify }: PredictionCardProps) => {
  const { prediction } = viewOf(record);
  const predict = (answer: number) => {
    const current = ensureRecord(labStore.getProgress(), exercise.id);
    Object.assign(current, predictionPatch(exercise, answer));
    saveLab();
    syncAfterPrediction(exercise, notify);
  };

  return (
    <section className="exercise-prediction">
      <p className="exercise-kicker">Primero, tu hipótesis</p>
      <h2>Antes de tocar el código…</h2>
      <p className="exercise-question">{exercise.prediction.question}</p>
      <div className="exercise-options">
        {exercise.prediction.options.map((option, index) => (
          <button
            key={option}
            className={
              prediction !== undefined && index === exercise.prediction.answer ? 'is-right' : ''
            }
            aria-pressed={prediction === index}
            onClick={() => predict(index)}
          >
            {option}
          </button>
        ))}
      </div>
      <div id="lab-prediction-feedback" aria-live="polite">
        <PredictionFeedback exercise={exercise} record={record} />
      </div>
    </section>
  );
};

export default PredictionCard;
