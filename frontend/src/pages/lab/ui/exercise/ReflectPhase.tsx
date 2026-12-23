import { useState } from 'react';
import {
  ensureRecord,
  isReflectionSolved,
  labStore,
  selfAssessmentPatch,
  type Confidence,
  type Exercise,
  type LabRecord,
} from '../../../../entities/exercise';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import { currentTime } from '../../lib/browser';
import { saveLab } from '../../model/mission-engines';
import { viewOf } from '../../model/record-view';
import ConceptSources from './ConceptSources';

const CONFIDENCE_OPTIONS: readonly (readonly [Confidence, string, string])[] = [
  ['again', 'Todavía me cuesta', 'Revisarlo mañana'],
  ['practice', 'Lo entiendo, quiero otra vuelta', 'Volver en 3 días'],
  ['confident', 'Puedo explicarlo sin mirar', 'Volver en una semana'],
];
const REFLECTION_MIN_LENGTH = 40;

interface ReflectPhaseProps {
  exercise: Exercise;
  record: LabRecord;
  isLast: boolean;
  lastLabel: string;
  notify: (message: string) => void;
  onPhase: (phase: ExercisePhase) => void;
  onNext: () => void;
}

const ReflectStatus = ({ exercise, record }: Pick<ReflectPhaseProps, 'exercise' | 'record'>) => (
  <div id="lab-reflect-status" role="status">
    {isReflectionSolved(exercise, record) ? (
      <div className="lab-achievement">
        <span className="achievement-icon" aria-hidden="true">
          ✳
        </span>
        <div>
          <strong>
            {record.assisted === true
              ? 'Lo exploraste con una solución de apoyo.'
              : 'Lo hiciste funcionar. Ahora hacelo tuyo.'}
          </strong>
          <p>
            {`Los ${exercise.tests.length} casos pasaron. La comprensión se afianza cuando podés explicarlo y resolver una variante.`}
          </p>
        </div>
      </div>
    ) : (
      <div className="coach-callout">
        Podés reflexionar en cualquier momento. Para verificar este código, volvé a Experimentá y
        ejecutá las pruebas.
      </div>
    )}
  </div>
);

function drawnReflectionStatus(record: LabRecord): string {
  return viewOf(record).reflection.trim().length >= REFLECTION_MIN_LENGTH
    ? 'Explicación guardada. No la calificamos por longitud: contrastala con el razonamiento de abajo.'
    : 'Escribir tu razonamiento suma una oportunidad de recordar. Se guarda automáticamente.';
}

const ReflectPhase = ({
  exercise,
  record,
  isLast,
  lastLabel,
  notify,
  onPhase,
  onNext,
}: ReflectPhaseProps) => {
  const [typedStatus, setTypedStatus] = useState<string | null>(null);
  const view = viewOf(record);

  const writeReflection = (value: string) => {
    ensureRecord(labStore.getProgress(), exercise.id).reflection = value;
    saveLab();
    setTypedStatus(
      labStore.storageAvailable()
        ? 'Tu explicación está guardada. Contrastala con el razonamiento del revisor.'
        : 'El guardado no está disponible: exportá tu avance.',
    );
  };

  const assess = (confidence: Confidence) => {
    Object.assign(
      ensureRecord(labStore.getProgress(), exercise.id),
      selfAssessmentPatch(confidence, currentTime()),
    );
    saveLab();
    setTypedStatus(null);
    notify('Repaso agendado en tu mapa de aprendizaje.');
  };

  return (
    <>
      <ReflectStatus exercise={exercise} record={record} />
      <div className="reflect-layout">
        <section className="reflect-panel">
          <h2>¿Cómo se lo explicarías a alguien?</h2>
          <p>
            Contá qué cambiaste, por qué funciona y qué caso podría romper una solución ingenua.
            Podés usar un ejemplo propio.
          </p>
          <label>
            <span className="field-label">Tu explicación, en tus palabras</span>
            <textarea
              className="reflection-input"
              id="lab-reflection"
              name="reflexion"
              autoComplete="off"
              maxLength={10000}
              placeholder="Mi primera idea era… Ahora entiendo que… Un caso que tengo que cuidar es…"
              defaultValue={view.reflection}
              onChange={(event) => writeReflection(event.target.value)}
            />
          </label>
          <p id="lab-reflection-status" className="note-state">
            {typedStatus ?? drawnReflectionStatus(record)}
          </p>
          <details className="lab-reasoning">
            <summary>Contrastar con el razonamiento del revisor</summary>
            <p>{exercise.review.success}</p>
            <p>
              <strong>Cuidado con esta idea:</strong>
              {` ${exercise.review.pitfall}`}
            </p>
          </details>
          <div className="transfer-card">
            <h3>Ahora cambiá una condición.</h3>
            <p>{exercise.transfer}</p>
            <button className="button small secondary" onClick={() => onPhase('code')}>
              Volver al editor ↗
            </button>
          </div>
        </section>
        <section className="reflect-panel">
          <h2>¿Cuándo querés volver a esto?</h2>
          <p>
            Esta es tu autoevaluación. Elegí con honestidad: pedir más práctica también es avanzar.
          </p>
          <div className="confidence-options">
            {CONFIDENCE_OPTIONS.map(([id, title, description]) => (
              <button key={id} aria-pressed={view.confidence === id} onClick={() => assess(id)}>
                {title}
                <small>{description}</small>
              </button>
            ))}
          </div>
          {view.reviewAt ? (
            <p className="note-state">
              {`Próximo repaso: ${new Date(view.reviewAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })}. No enviamos notificaciones.`}
            </p>
          ) : null}
          <ConceptSources sources={exercise.sources} />
        </section>
      </div>
      <div className="lab-phase-footer">
        <p>Podés volver a cualquier ejercicio. Las soluciones y las notas quedan guardadas.</p>
        <button className="button" onClick={onNext}>
          {`${isLast ? lastLabel : 'Siguiente experimento'} →`}
        </button>
      </div>
    </>
  );
};

export default ReflectPhase;
